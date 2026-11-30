/*:
 * @target MZ
 * @plugindesc 橫向 iPad 虛擬搖桿（不重複 Hendrix 快捷欄按鈕）
 * @author MATH ARPG
 * @help
 * 畫面左下是虛擬搖桿，只負責移動。
 * 攻擊、技能、血包等沿用 Hendrix 快捷欄原本的細槽，本插件不再建立那些按鈕，
 * 以免擋住或誤觸原本的點擊區。
 * 對話或出題時會暫時收起搖桿，避免擋住選項窗。
 */
(() => {
    "use strict";

    // 160x160，底邊 536；Item 槽頂約 544.6，空隙 8.6px。不覆蓋時限計時器 (8, 8, 280, 52)。
    const STICK = { x: 24, y: 376, w: 160, h: 160 };
    const KEYS = ["up", "down", "left", "right"];
    const held = {};
    const latch = {};
    KEYS.forEach(function(key) {
        held[key] = false;
        latch[key] = 0;
    });

    let root = null;
    let stickPointer = null;
    let touchBlockUntil = 0;
    const pressedButtons = {};
    const ui = {};

    function ensureRoot() {
        if (root && document.body.contains(root)) return root;
        if (root && root.parentNode) root.parentNode.removeChild(root);
        const leftover = document.getElementById("math-touch");
        if (leftover && leftover.parentNode) leftover.parentNode.removeChild(leftover);
        root = document.createElement("div");
        root.id = "math-touch";
        root.style.cssText = "position:fixed;left:0;top:0;z-index:40;pointer-events:none;touch-action:none;user-select:none;-webkit-user-select:none;";
        document.body.appendChild(root);
        buildControls();
        return root;
    }

    function buildControls() {
        ui.stick = document.createElement("div");
        ui.stick.dataset.mathStick = "1";
        ui.stick.style.cssText = "position:fixed;pointer-events:auto;touch-action:none;border-radius:50%;background:rgba(255,255,255,0.16);border:3px solid rgba(255,255,255,0.85);display:none;";
        ui.knob = document.createElement("div");
        ui.knob.style.cssText = "position:absolute;border-radius:50%;background:rgba(255,255,255,0.9);pointer-events:none;";
        ui.stick.appendChild(ui.knob);
        root.appendChild(ui.stick);
    }

    function canvasRect() {
        const canvas = document.querySelector("canvas");
        if (!canvas) return null;
        const rect = canvas.getBoundingClientRect();
        if (rect.width < 20 || rect.height < 20) return null;
        return rect;
    }

    function place(el, box, rect, x, y, w, h) {
        const sx = rect.width / box.w;
        const sy = rect.height / box.h;
        el.style.left = (rect.left + x * sx) + "px";
        el.style.top = (rect.top + y * sy) + "px";
        el.style.width = (w * sx) + "px";
        el.style.height = (h * sy) + "px";
    }

    function hideStick() {
        if (!ui.stick) return;
        ui.stick.style.display = "none";
        ui.stick.style.pointerEvents = "none";
        stickPointer = null;
        resetKnob();
    }

    function layout() {
        if (!root) return;
        const rect = canvasRect();
        const scene = SceneManager._scene;
        const onMap = scene && scene instanceof Scene_Map && scene.isActive();
        const busy = !!($gameMessage && $gameMessage.isBusy());
        if (!rect || !onMap || busy) {
            if (root) root.style.display = "none";
            hideStick();
            clearHeld();
            return;
        }
        root.style.display = "block";
        const box = { w: Graphics.boxWidth || 1280, h: Graphics.boxHeight || 720 };
        ui.stick.style.display = "block";
        ui.stick.style.pointerEvents = "auto";
        place(ui.stick, box, rect, STICK.x, STICK.y, STICK.w, STICK.h);
        ui.knob.style.width = "40%";
        ui.knob.style.height = "40%";
        if (!stickPointer) resetKnob();
    }

    function resetKnob() {
        if (!ui.knob) return;
        ui.knob.style.left = "30%";
        ui.knob.style.top = "30%";
    }

    function clearHeld() {
        KEYS.forEach(function(key) { held[key] = false; });
        stickPointer = null;
        Object.keys(pressedButtons).forEach(function(id) { delete pressedButtons[id]; });
        resetKnob();
    }

    function applyDirections(dx, dy, limit) {
        const dead = limit * 0.28;
        held.left = dx < -dead;
        held.right = dx > dead;
        held.up = dy < -dead;
        held.down = dy > dead;
    }

    function pointerId(e) {
        if (e.changedTouches && e.changedTouches[0]) return "t" + e.changedTouches[0].identifier;
        if (e.touches && e.touches[0] && e.type === "touchstart") return "t" + e.touches[0].identifier;
        return "mouse";
    }

    function pointOf(e) {
        if (e.changedTouches && e.changedTouches[0]) {
            return { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY, id: "t" + e.changedTouches[0].identifier };
        }
        if (e.touches && e.touches.length) {
            return { x: e.touches[0].clientX, y: e.touches[0].clientY, id: "t" + e.touches[0].identifier };
        }
        return { x: e.clientX, y: e.clientY, id: "mouse" };
    }

    function controlName(target) {
        const el = target && target.closest ? target.closest("[data-math-stick]") : null;
        if (!el || !root || root.style.display === "none") return "";
        if (ui.stick && ui.stick.style.display === "none") return "";
        if (ui.stick && ui.stick.style.pointerEvents === "none") return "";
        if (el.dataset.mathStick) return "stick";
        return "";
    }

    function beginControl(name, id, point) {
        if (name !== "stick") return;
        pressedButtons[id] = name;
        stickPointer = id;
        moveStick(point);
    }

    function moveStick(point) {
        if (!ui.stick || ui.stick.style.display === "none") return;
        const rect = ui.stick.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        let dx = point.x - cx;
        let dy = point.y - cy;
        const limit = rect.width * 0.32;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        if (dist > limit) {
            dx = dx / dist * limit;
            dy = dy / dist * limit;
        }
        ui.knob.style.left = (((rect.width / 2 + dx) / rect.width) * 100 - 20) + "%";
        ui.knob.style.top = (((rect.height / 2 + dy) / rect.height) * 100 - 20) + "%";
        applyDirections(dx, dy, limit);
    }

    function endControl(id) {
        const name = pressedButtons[id];
        delete pressedButtons[id];
        if (name === "stick" || stickPointer === id) {
            stickPointer = null;
            held.up = held.down = held.left = held.right = false;
            resetKnob();
        }
    }

    function onDown(e) {
        const name = controlName(e.target);
        if (!name) return;
        if (e.type === "mousedown" && Date.now() < touchBlockUntil) {
            e.preventDefault();
            e.stopPropagation();
            return;
        }
        e.preventDefault();
        e.stopPropagation();
        const point = pointOf(e);
        beginControl(name, point.id, point);
    }

    function onMove(e) {
        if (!stickPointer) return;
        let point = null;
        if (e.touches) {
            for (let i = 0; i < e.touches.length; i++) {
                if ("t" + e.touches[i].identifier === stickPointer) {
                    point = { x: e.touches[i].clientX, y: e.touches[i].clientY };
                }
            }
        } else if (stickPointer === "mouse") {
            point = { x: e.clientX, y: e.clientY };
        }
        if (!point) return;
        e.preventDefault();
        e.stopPropagation();
        moveStick(point);
    }

    function onUp(e) {
        if (e.changedTouches) {
            for (let i = 0; i < e.changedTouches.length; i++) endControl("t" + e.changedTouches[i].identifier);
        } else {
            endControl("mouse");
        }
        const name = controlName(e.target);
        if (name) {
            e.preventDefault();
            e.stopPropagation();
        }
    }

    document.addEventListener("touchstart", function(e) {
        touchBlockUntil = Date.now() + 500;
        onDown(e);
    }, true);
    document.addEventListener("touchmove", onMove, true);
    document.addEventListener("touchend", function(e) {
        touchBlockUntil = Date.now() + 400;
        onUp(e);
    }, true);
    document.addEventListener("touchcancel", onUp, true);
    document.addEventListener("mousedown", onDown, true);
    document.addEventListener("mousemove", onMove, true);
    document.addEventListener("mouseup", onUp, true);

    function stripTouchClick(name) {
        const key = String(name || "").toLowerCase();
        return (key === "u" || key === "leftclick") && Date.now() < touchBlockUntil;
    }

    function withoutTouchClick(fn) {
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

    const _isPressed = Input.isPressed;
    Input.isPressed = function(name) {
        if (stripTouchClick(name)) return withoutTouchClick(() => _isPressed.call(this, name));
        return _isPressed.call(this, name);
    };
    const _isTriggered = Input.isTriggered;
    Input.isTriggered = function(name) {
        if (stripTouchClick(name)) return withoutTouchClick(() => _isTriggered.call(this, name));
        return _isTriggered.call(this, name);
    };

    const _updateInput = SceneManager.updateInputData;
    SceneManager.updateInputData = function() {
        KEYS.forEach(function(key) {
            const down = !!held[key] || latch[key] > 0;
            Input._currentState[key] = down;
            if (latch[key] > 0) latch[key] -= 1;
        });
        _updateInput.call(this);
    };

    const _mapUpdate = Scene_Map.prototype.update;
    Scene_Map.prototype.update = function() {
        ensureRoot();
        layout();
        _mapUpdate.call(this);
    };

    const _mapStop = Scene_Map.prototype.stop;
    Scene_Map.prototype.stop = function() {
        if (root) root.style.display = "none";
        hideStick();
        clearHeld();
        _mapStop.call(this);
    };

    window.MATH_touchStickActive = function() {
        return !!(stickPointer || held.up || held.down || held.left || held.right);
    };

    const _mapStart = Scene_Map.prototype.start;
    Scene_Map.prototype.start = function() {
        _mapStart.call(this);
        ensureRoot();
        layout();
    };
})();
