/*:
 * @target MZ
 * @plugindesc 平板觸控：左半邊浮動搖桿，右邊五顆即時鍵
 * @author MATH ARPG
 * @help
 * 只在觸控裝置（粗指標）的地圖上出現。
 * 左手按在畫面左半邊，搖桿就出現在手指附近；放開就收起。
 * 右邊固定五顆：血包、普通攻擊、技1、技2、技3。沒有第六顆。
 * 五顆比以前更靠下，圓框和文字都比較透，地圖可以透出來。
 * 按下的當下就施放。按住普通攻擊時，U 會一直按著，和按住鍵盤 U 一樣連續揮劍。
 * 搖桿加上另一指點在五顆鍵以外，不再打開系統選單。鍵盤和滑鼠玩法維持原樣。
 * 手指在畫布、搖桿或右邊空白處拖動時，網頁不會跟著滑、回彈或放大。
 * 文字輸入和可以捲的題目區塊仍交給瀏覽器，鍵盤可以打字。
 */
(() => {
    "use strict";

    const STICK = 160;
    const KEYS = ["up", "down", "left", "right"];
    const NATIVE_SLOT_IDS = {
        1791359613814: true,
        1791359681931: true,
        1791359696384: true,
        1791359744603: true,
        1791359779300: true
    };
    // 1280×720 的遊戲座標。全部在右半邊，攻擊最大，沒有第六顆。
    // 比上一版再往下 48 個遊戲像素。720 高的畫面裡，最下面一顆底邊仍留在畫面內。
    const BUTTON_DROP = 48;
    const BUTTONS = [
        { id: "item", label: "血包", key: "g", x: 948, y: 512 + BUTTON_DROP, w: 82, h: 82 },
        { id: "attack", label: "攻擊", key: "u", attack: true, x: 1148, y: 470 + BUTTON_DROP, w: 112, h: 112 },
        { id: "skill1", label: "技1", key: "q", x: 1048, y: 498 + BUTTON_DROP, w: 86, h: 86 },
        { id: "skill2", label: "技2", key: "c", x: 1072, y: 372 + BUTTON_DROP, w: 86, h: 86 },
        { id: "skill3", label: "技3", key: "f", x: 1174, y: 360 + BUTTON_DROP, w: 86, h: 86 }
    ];

    const held = { up: false, down: false, left: false, right: false };
    const stickOwned = { up: false, down: false, left: false, right: false };
    const heldKeys = new Set();
    const edgeKeys = new Set();
    const buttonPointers = new Map();

    let root = null;
    const ui = { buttons: {} };
    let stickPointer = null;
    let stickCenter = null;
    let stickVisible = false;
    let lastPointerIsTouch = false;
    let lastTouchAt = 0;
    let inputWrapped = false;

    function boxSize() {
        return {
            w: (typeof Graphics !== "undefined" && Graphics.boxWidth) || 1280,
            h: (typeof Graphics !== "undefined" && Graphics.boxHeight) || 720
        };
    }

    function canvasEl() {
        return document.querySelector("canvas");
    }

    function canvasRect() {
        const canvas = canvasEl();
        if (!canvas || !canvas.getBoundingClientRect) return null;
        const rect = canvas.getBoundingClientRect();
        if (rect.width < 20 || rect.height < 20) return null;
        return rect;
    }

    function onMap() {
        const scene = typeof SceneManager !== "undefined" ? SceneManager._scene : null;
        return !!(scene && typeof Scene_Map !== "undefined" && scene instanceof Scene_Map &&
            scene.isActive && scene.isActive());
    }

    function busy() {
        return !!(typeof $gameMessage !== "undefined" && $gameMessage &&
            $gameMessage.isBusy && $gameMessage.isBusy());
    }

    function touchHudWanted() {
        if (typeof window.MATH_touchForce === "boolean") return window.MATH_touchForce;
        const mq = function(query) {
            return !!(window.matchMedia && window.matchMedia(query).matches);
        };
        if (mq("(pointer: coarse)")) return true;
        const points = navigator.maxTouchPoints || 0;
        if (mq("(hover: none)") && points > 0) return true;
        return false;
    }

    function controlsActive() {
        return touchHudWanted() && onMap() && !busy();
    }

    function ensureRoot() {
        if (root && document.body.contains(root)) return root;
        if (root && root.parentNode) root.parentNode.removeChild(root);
        const leftover = document.getElementById("math-touch");
        if (leftover && leftover.parentNode) leftover.parentNode.removeChild(leftover);
        root = document.createElement("div");
        root.id = "math-touch";
        root.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;z-index:40;pointer-events:none;touch-action:none;user-select:none;-webkit-user-select:none;";
        document.body.appendChild(root);
        buildControls();
        return root;
    }

    function makeButton(spec) {
        const el = document.createElement("button");
        el.type = "button";
        el.dataset.mathButton = spec.id;
        el.setAttribute("aria-label", spec.label);
        el.style.cssText = [
            "position:fixed",
            "pointer-events:auto",
            "touch-action:none",
            "border-radius:50%",
            "border:3px solid rgba(255,255,255,0.34)",
            "color:rgba(255,255,255,0.5)",
            "font-weight:700",
            "text-shadow:0 1px 2px rgba(0,0,0,0.35)",
            "box-shadow:none",
            "padding:0",
            "line-height:1.1",
            "display:none"
        ].join(";");
        el.style.background = spec.attack ? "rgba(196,64,48,0.28)" : "rgba(20,24,32,0.16)";
        el.style.fontSize = spec.attack ? "22px" : "18px";
        const name = document.createElement("div");
        name.dataset.mathLabel = spec.id;
        name.textContent = spec.label;
        name.style.pointerEvents = "none";
        el.appendChild(name);
        if (spec.id === "item") {
            const qty = document.createElement("div");
            qty.dataset.mathQty = "item";
            qty.style.cssText = "position:absolute;right:6px;bottom:4px;font-size:14px;pointer-events:none;";
            qty.textContent = "";
            el.appendChild(qty);
        }
        return el;
    }

    function buildControls() {
        ui.stick = document.createElement("div");
        ui.stick.dataset.mathStick = "1";
        ui.stick.style.cssText = "position:fixed;pointer-events:none;touch-action:none;border-radius:50%;background:rgba(255,255,255,0.16);border:3px solid rgba(255,255,255,0.85);display:none;box-sizing:border-box;";
        ui.knob = document.createElement("div");
        ui.knob.style.cssText = "position:absolute;width:40%;height:40%;left:30%;top:30%;border-radius:50%;background:rgba(255,255,255,0.92);pointer-events:none;";
        ui.stick.appendChild(ui.knob);
        root.appendChild(ui.stick);
        BUTTONS.forEach(function(spec) {
            const el = makeButton(spec);
            ui.buttons[spec.id] = el;
            root.appendChild(el);
        });
    }

    function place(el, rect, x, y, w, h) {
        const box = boxSize();
        const sx = rect.width / box.w;
        const sy = rect.height / box.h;
        el.style.left = (rect.left + x * sx) + "px";
        el.style.top = (rect.top + y * sy) + "px";
        el.style.width = (w * sx) + "px";
        el.style.height = (h * sy) + "px";
    }

    function resetKnob() {
        if (!ui.knob) return;
        ui.knob.style.left = "30%";
        ui.knob.style.top = "30%";
    }

    function hideStick() {
        stickPointer = null;
        stickVisible = false;
        stickCenter = null;
        KEYS.forEach(function(key) { held[key] = false; });
        if (ui.stick) ui.stick.style.display = "none";
        resetKnob();
    }

    function hideButtons() {
        BUTTONS.forEach(function(spec) {
            const el = ui.buttons[spec.id];
            if (el) el.style.display = "none";
        });
    }

    function packCount() {
        try {
            if (typeof $gameParty === "undefined" || !$gameParty || typeof $dataItems === "undefined") return "";
            const small = $dataItems[7];
            const large = $dataItems[8];
            let n = 0;
            if (small) n += $gameParty.numItems(small) || 0;
            if (large) n += $gameParty.numItems(large) || 0;
            return String(n);
        } catch (e) {
            return "";
        }
    }

    function showStickAt(gameX, gameY, rect) {
        const box = boxSize();
        const half = STICK / 2;
        const x = Math.max(half, Math.min(gameX, box.w * 0.5 - half));
        const y = Math.max(half, Math.min(gameY, box.h - half));
        stickCenter = { x: x, y: y };
        stickVisible = true;
        ui.stick.style.display = "block";
        place(ui.stick, rect, x - half, y - half, STICK, STICK);
        resetKnob();
        KEYS.forEach(function(key) { held[key] = false; });
    }

    function layout() {
        ensureRoot();
        const rect = canvasRect();
        const active = controlsActive() && !!rect;
        if (!active) {
            if (root) root.style.display = "none";
            hideStick();
            hideButtons();
            buttonPointers.clear();
            heldKeys.clear();
            return;
        }
        root.style.display = "block";
        BUTTONS.forEach(function(spec) {
            const el = ui.buttons[spec.id];
            el.style.display = "block";
            place(el, rect, spec.x, spec.y, spec.w, spec.h);
            const pressed = Array.from(buttonPointers.values()).indexOf(spec.id) >= 0;
            el.style.transform = pressed ? "scale(0.94)" : "none";
        });
        const qty = root.querySelector("[data-math-qty='item']");
        if (qty) qty.textContent = packCount();
        if (stickVisible && stickCenter && stickPointer) {
            place(ui.stick, rect, stickCenter.x - STICK / 2, stickCenter.y - STICK / 2, STICK, STICK);
        } else if (!stickPointer) {
            hideStick();
        }
    }

    function clientToGame(clientX, clientY) {
        const rect = canvasRect();
        const box = boxSize();
        if (!rect) return { x: clientX, y: clientY };
        return {
            x: (clientX - rect.left) * box.w / rect.width,
            y: (clientY - rect.top) * box.h / rect.height
        };
    }

    function hitButton(game) {
        for (let i = BUTTONS.length - 1; i >= 0; i--) {
            const spec = BUTTONS[i];
            if (game.x >= spec.x && game.x <= spec.x + spec.w &&
                game.y >= spec.y && game.y <= spec.y + spec.h) {
                return spec;
            }
        }
        return null;
    }

    function buttonById(id) {
        for (let i = 0; i < BUTTONS.length; i++) {
            if (BUTTONS[i].id === id) return BUTTONS[i];
        }
        return null;
    }

    function pressButton(spec) {
        if (!heldKeys.has(spec.key)) edgeKeys.add(spec.key);
        heldKeys.add(spec.key);
    }

    function releaseButton(spec) {
        if (!spec) return;
        let still = false;
        buttonPointers.forEach(function(id) {
            if (id === spec.id) still = true;
        });
        if (!still) heldKeys.delete(spec.key);
    }

    function moveStick(clientX, clientY) {
        if (!stickVisible || !ui.stick || !stickCenter) return;
        const rect = ui.stick.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        let dx = clientX - cx;
        let dy = clientY - cy;
        const limit = rect.width * 0.32;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        if (dist > limit) {
            dx = dx / dist * limit;
            dy = dy / dist * limit;
        }
        ui.knob.style.left = (((rect.width / 2 + dx) / rect.width) * 100 - 20) + "%";
        ui.knob.style.top = (((rect.height / 2 + dy) / rect.height) * 100 - 20) + "%";
        const dead = limit * 0.28;
        held.left = dx < -dead;
        held.right = dx > dead;
        held.up = dy < -dead;
        held.down = dy > dead;
    }

    function eachDisplay(node, fn, seen) {
        if (!node || seen.has(node)) return;
        seen.add(node);
        fn(node);
        const kids = node.children;
        if (!kids || !kids.length) return;
        for (let i = 0; i < kids.length; i++) eachDisplay(kids[i], fn, seen);
    }

    function syncNativeSlots(hide) {
        const scene = typeof SceneManager !== "undefined" ? SceneManager._scene : null;
        if (!scene) return;
        const found = [];
        eachDisplay(scene, function(node) {
            if (node && node._elId && NATIVE_SLOT_IDS[node._elId]) found.push(node);
        }, new Set());
        found.forEach(function(sprite) {
            if (hide) {
                if (!sprite._mathTouchHid) {
                    sprite._mathTouchWasVisible = sprite.visible !== false;
                    sprite._mathTouchHid = true;
                }
                sprite.visible = false;
            } else if (sprite._mathTouchHid) {
                sprite.visible = sprite._mathTouchWasVisible !== false;
                sprite._mathTouchHid = false;
            }
        });
    }

    function markTouch() {
        lastPointerIsTouch = true;
        lastTouchAt = Date.now();
    }

    function markMouse() {
        if (Date.now() - lastTouchAt < 40) return;
        lastPointerIsTouch = false;
    }

    function isTextEntry(node) {
        if (!node || node.nodeType !== 1) return false;
        if (node.isContentEditable) return true;
        const tag = node.tagName;
        if (tag === "TEXTAREA" || tag === "SELECT") return true;
        if (tag === "INPUT") {
            const type = String(node.type || "text").toLowerCase();
            if (type === "button" || type === "submit" || type === "reset" ||
                type === "checkbox" || type === "radio" || type === "range" ||
                type === "file" || type === "image" || type === "color") {
                return false;
            }
            return true;
        }
        return false;
    }

    // 文字框、錯誤訊息，以及遊戲畫面以外「自己可以捲」的區塊，仍交給瀏覽器。
    // 畫布、搖桿和五顆鍵不在這裡面，拖它們不會帶動整頁。
    function allowsBrowserGesture(event) {
        let el = event && event.target;
        if (!el) return false;
        if (el.nodeType !== 1) el = el.parentElement;
        while (el && el !== document.body && el !== document.documentElement) {
            if (el.id === "errorPrinter" || isTextEntry(el)) return true;
            if (el.id === "gameCanvas") return false;
            let style = null;
            try {
                style = window.getComputedStyle(el);
            } catch (e) {
                style = null;
            }
            if (style) {
                const oy = style.overflowY;
                const ox = style.overflowX;
                const scrollsY = (oy === "auto" || oy === "scroll" || oy === "overlay") &&
                    el.scrollHeight > el.clientHeight + 2;
                const scrollsX = (ox === "auto" || ox === "scroll" || ox === "overlay") &&
                    el.scrollWidth > el.clientWidth + 2;
                if (scrollsY || scrollsX) return true;
            }
            el = el.parentElement;
        }
        return false;
    }

    function blockPageGesture(event) {
        if (!event || allowsBrowserGesture(event)) return;
        if (event.cancelable) event.preventDefault();
    }

    function syncTextEntryLock(event) {
        let node = document.activeElement;
        if (event && event.type === "focusout") node = event.relatedTarget;
        if (event && event.type === "focusin") node = event.target || node;
        const typing = isTextEntry(node);
        document.documentElement.classList.toggle("math-text-entry", typing);
        if (document.body) document.body.classList.toggle("math-text-entry", typing);
    }

    function listen(target, type, fn, capture, passive) {
        try {
            target.addEventListener(type, fn, { capture: !!capture, passive: !!passive });
        } catch (e) {
            target.addEventListener(type, fn, !!capture);
        }
    }

    function beginTouch(touch, event) {
        if (allowsBrowserGesture(event)) return;
        if (!controlsActive()) return;
        markTouch();
        const game = clientToGame(touch.clientX, touch.clientY);
        const spec = hitButton(game);
        const rect = canvasRect();
        if (!rect) return;
        if (spec) {
            event.preventDefault();
            event.stopPropagation();
            buttonPointers.set(touch.identifier, spec.id);
            pressButton(spec);
            layout();
            return;
        }
        const box = boxSize();
        // 右半邊空白和右上角選單鈕只擋網頁捲動，不攔截事件。選單鈕的 virtualClick 仍收得到。
        if (game.x >= box.w * 0.5) return;
        if (stickPointer !== null) return;
        event.preventDefault();
        event.stopPropagation();
        stickPointer = touch.identifier;
        showStickAt(game.x, game.y, rect);
    }

    function onTouchStart(event) {
        blockPageGesture(event);
        if (touchHudWanted()) markTouch();
        if (!event.changedTouches) return;
        for (let i = 0; i < event.changedTouches.length; i++) {
            beginTouch(event.changedTouches[i], event);
        }
    }

    function onTouchMove(event) {
        blockPageGesture(event);
        if (stickPointer === null || !event.touches) return;
        for (let i = 0; i < event.touches.length; i++) {
            const touch = event.touches[i];
            if (touch.identifier === stickPointer) {
                if (event.cancelable) event.preventDefault();
                moveStick(touch.clientX, touch.clientY);
            }
        }
    }

    function onTouchEnd(event) {
        if (!event.changedTouches) return;
        for (let i = 0; i < event.changedTouches.length; i++) {
            const touch = event.changedTouches[i];
            if (touch.identifier === stickPointer) hideStick();
            if (buttonPointers.has(touch.identifier)) {
                const id = buttonPointers.get(touch.identifier);
                buttonPointers.delete(touch.identifier);
                releaseButton(buttonById(id));
                if (controlsActive()) layout();
            }
        }
    }

    function onPointerDown(event) {
        if (!event || event.pointerType === "touch") return;
        if (allowsBrowserGesture(event)) return;
        markMouse();
        if (!controlsActive() || event.button !== 0) return;
        const game = clientToGame(event.clientX, event.clientY);
        const spec = hitButton(game);
        if (!spec) return;
        event.preventDefault();
        event.stopPropagation();
        buttonPointers.set("m" + event.pointerId, spec.id);
        pressButton(spec);
        layout();
    }

    function onPointerUp(event) {
        if (!event || event.pointerType === "touch") return;
        const token = "m" + event.pointerId;
        if (!buttonPointers.has(token)) return;
        const id = buttonPointers.get(token);
        buttonPointers.delete(token);
        releaseButton(buttonById(id));
        if (controlsActive()) layout();
    }

    // passive 必須是 false，否則瀏覽器會忽略 preventDefault，整頁仍跟著手指走。
    listen(window, "touchstart", onTouchStart, true, false);
    listen(window, "touchmove", onTouchMove, true, false);
    listen(window, "touchend", onTouchEnd, true, true);
    listen(window, "touchcancel", onTouchEnd, true, true);
    listen(document, "touchstart", blockPageGesture, true, false);
    listen(document, "touchmove", blockPageGesture, true, false);
    listen(document, "gesturestart", blockPageGesture, true, false);
    listen(document, "gesturechange", blockPageGesture, true, false);
    listen(window, "focusin", syncTextEntryLock, true, true);
    listen(window, "focusout", syncTextEntryLock, true, true);
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("pointerup", onPointerUp, true);
    window.addEventListener("pointercancel", onPointerUp, true);

    function shouldStripTouchAttack(name) {
        const key = String(name || "").toLowerCase();
        return touchHudWanted() && lastPointerIsTouch && (key === "u" || key === "leftclick");
    }

    function withoutTouch(fn) {
        if (typeof TouchInput === "undefined") return fn();
        const pressed = TouchInput.isPressed;
        const triggered = TouchInput.isTriggered;
        TouchInput.isPressed = function() { return false; };
        TouchInput.isTriggered = function() { return false; };
        try { return fn(); }
        finally {
            TouchInput.isPressed = pressed;
            TouchInput.isTriggered = triggered;
        }
    }

    function wrapInput() {
        if (inputWrapped || typeof Input === "undefined" || !Input.isPressed || !Input.isTriggered) return;
        inputWrapped = true;
        const prevPressed = Input.isPressed;
        const prevTriggered = Input.isTriggered;
        Input.isPressed = function(name) {
            const key = String(name || "").toLowerCase();
            if (heldKeys.has(key)) return true;
            if (shouldStripTouchAttack(key)) return withoutTouch(function() { return prevPressed.call(Input, name); });
            return prevPressed.call(Input, name);
        };
        Input.isTriggered = function(name) {
            const key = String(name || "").toLowerCase();
            if (edgeKeys.has(key)) return true;
            if (shouldStripTouchAttack(key)) return withoutTouch(function() { return prevTriggered.call(Input, name); });
            return prevTriggered.call(Input, name);
        };
    }

    function applyStickToInput() {
        if (typeof Input === "undefined" || !Input._currentState) return;
        KEYS.forEach(function(key) {
            if (stickPointer !== null) {
                Input._currentState[key] = !!held[key];
                stickOwned[key] = true;
            } else if (stickOwned[key]) {
                Input._currentState[key] = false;
                stickOwned[key] = false;
            }
        });
    }

    function consumeEdges() {
        edgeKeys.clear();
    }

    wrapInput();

    const _updateInput = SceneManager.updateInputData;
    SceneManager.updateInputData = function() {
        wrapInput();
        applyStickToInput();
        _updateInput.call(this);
    };

    const _updateScene = SceneManager.updateScene;
    SceneManager.updateScene = function() {
        _updateScene.call(this);
        syncNativeSlots(controlsActive());
        consumeEdges();
    };

    // 搖桿還按著時，另一指點在五顆鍵外面會讓 touches.length >= 2。
    // RPG Maker 把這看成取消，而這個專案的右鍵選單是開著的，所以系統選單會被打開。
    // 觸控畫面上，這種取消不再叫出選單。鍵盤的選單鍵、以及右上角選單鈕的 virtualClick，仍然有效。
    const _isMenuCalled = Scene_Map.prototype.isMenuCalled;
    Scene_Map.prototype.isMenuCalled = function() {
        if (touchHudWanted() && typeof TouchInput !== "undefined" &&
            TouchInput.isCancelled && TouchInput.isCancelled()) {
            const menuKey = typeof Input !== "undefined" && Input.isTriggered && Input.isTriggered("menu");
            if (!menuKey) return false;
        }
        return _isMenuCalled.call(this);
    };

    const _mapUpdate = Scene_Map.prototype.update;
    Scene_Map.prototype.update = function() {
        ensureRoot();
        layout();
        _mapUpdate.call(this);
    };

    const _mapStop = Scene_Map.prototype.stop;
    Scene_Map.prototype.stop = function() {
        hideStick();
        hideButtons();
        heldKeys.clear();
        edgeKeys.clear();
        buttonPointers.clear();
        if (root) root.style.display = "none";
        syncNativeSlots(false);
        _mapStop.call(this);
    };

    function pointIn(px, py, rect, pad) {
        const extra = pad || 0;
        return px >= rect.x - extra && py >= rect.y - extra &&
            px <= rect.x + rect.w + extra && py <= rect.y + rect.h + extra;
    }

    window.MATH_touchStickActive = function() {
        return !!(stickPointer !== null || held.up || held.down || held.left || held.right);
    };

    window.MATH_touchCovers = function(px, py) {
        if (!controlsActive()) return false;
        for (let i = 0; i < BUTTONS.length; i++) {
            if (pointIn(px, py, BUTTONS[i], 8)) return true;
        }
        if (stickVisible && stickCenter) {
            return pointIn(px, py, {
                x: stickCenter.x - STICK / 2,
                y: stickCenter.y - STICK / 2,
                w: STICK,
                h: STICK
            }, 0);
        }
        return false;
    };

    window.MATH_touchDebug = function() {
        const nodes = root ? root.querySelectorAll("[data-math-button]") : [];
        const shown = [];
        for (let i = 0; i < nodes.length; i++) {
            if (nodes[i].style.display !== "none") shown.push(nodes[i].dataset.mathButton);
        }
        return {
            wanted: touchHudWanted(),
            active: controlsActive(),
            buttons: BUTTONS.map(function(spec) { return { id: spec.id, x: spec.x, y: spec.y, w: spec.w, h: spec.h, key: spec.key }; }),
            shown: shown,
            stick: {
                visible: !!(ui.stick && ui.stick.style.display !== "none" && stickVisible),
                x: stickCenter ? stickCenter.x : null,
                y: stickCenter ? stickCenter.y : null
            },
            heldDirs: { up: held.up, down: held.down, left: held.left, right: held.right },
            edges: Array.from(edgeKeys),
            heldKeys: Array.from(heldKeys)
        };
    };
})();
