/*:
 * @target MZ
 * @plugindesc 橫向 iPad 搖桿、攻擊、衝刺、對話、技能鍵和血包數量
 * @author MATH ARPG
 * @help
 * 畫面左下是搖桿。右下是攻擊、衝刺、對話。
 * 三個技能鍵直接施放已裝備的技能。血包鍵會顯示剩餘數量。
 * 對話視窗開著時，右上角的「繼續」會送出確定。
 */
(() => {
    "use strict";

    const KEYS = ["up", "down", "left", "right", "u", "space", "ok"];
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

    function ensureRoot() {
        if (root) return root;
        root = document.createElement("div");
        root.id = "math-touch";
        root.style.cssText = "position:fixed;left:0;top:0;z-index:40;pointer-events:none;touch-action:none;user-select:none;-webkit-user-select:none;";
        document.body.appendChild(root);
        buildControls();
        return root;
    }

    function button(id, label, className) {
        const el = document.createElement("button");
        el.type = "button";
        el.dataset.mathBtn = id;
        el.className = className || "";
        el.textContent = label;
        el.style.cssText = [
            "position:fixed",
            "pointer-events:auto",
            "touch-action:none",
            "border:3px solid rgba(255,255,255,0.92)",
            "border-radius:22px",
            "background:rgba(16,22,32,0.78)",
            "color:#fff",
            "font-family:'Microsoft JhengHei','PingFang TC',sans-serif",
            "font-weight:700",
            "line-height:1.15",
            "white-space:pre-line",
            "text-align:center",
            "padding:0",
            "margin:0"
        ].join(";");
        root.appendChild(el);
        return el;
    }

    const ui = {};

    function buildControls() {
        ui.stick = document.createElement("div");
        ui.stick.dataset.mathStick = "1";
        ui.stick.style.cssText = "position:fixed;pointer-events:auto;touch-action:none;border-radius:50%;background:rgba(255,255,255,0.16);border:3px solid rgba(255,255,255,0.85);";
        ui.knob = document.createElement("div");
        ui.knob.style.cssText = "position:absolute;border-radius:50%;background:rgba(255,255,255,0.9);";
        ui.stick.appendChild(ui.knob);
        root.appendChild(ui.stick);
        ui.attack = button("attack", "攻擊");
        ui.dash = button("dash", "衝刺");
        ui.talk = button("talk", "對話");
        ui.pack = button("pack", "血包\n×0");
        ui.s1 = button("s0", "技能1");
        ui.s2 = button("s1", "技能2");
        ui.s3 = button("s2", "技能3");
        ui.go = button("go", "繼續");
        ui.attack.style.background = "rgba(150,48,32,0.88)";
        ui.dash.style.background = "rgba(140,96,20,0.88)";
        ui.pack.style.background = "rgba(24,110,64,0.88)";
        ui.go.style.background = "rgba(20,70,140,0.92)";
        ui.go.style.display = "none";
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
        el.style.fontSize = Math.max(16, Math.round(22 * sx)) + "px";
    }

    function layout() {
        if (!root) return;
        const rect = canvasRect();
        const scene = SceneManager._scene;
        const onMap = scene && scene instanceof Scene_Map && scene.isActive();
        if (!rect || !onMap) {
            root.style.display = "none";
            clearHeld();
            return;
        }
        root.style.display = "block";
        const box = { w: Graphics.boxWidth || 1280, h: Graphics.boxHeight || 720 };
        const busy = !!($gameMessage && $gameMessage.isBusy());
        const combat = busy ? "none" : "block";
        [ui.stick, ui.attack, ui.dash, ui.talk, ui.pack, ui.s1, ui.s2, ui.s3].forEach(function(el) {
            el.style.display = combat;
        });
        ui.go.style.display = busy ? "block" : "none";
        if (busy) {
            held.up = held.down = held.left = held.right = held.u = held.space = false;
            stickPointer = null;
            resetKnob();
        }
        place(ui.stick, box, rect, 24, 430, 250, 250);
        ui.knob.style.width = "40%";
        ui.knob.style.height = "40%";
        place(ui.s1, box, rect, 820, 300, 130, 120);
        place(ui.s2, box, rect, 960, 300, 130, 120);
        place(ui.s3, box, rect, 1100, 300, 150, 120);
        place(ui.pack, box, rect, 820, 440, 130, 110);
        place(ui.dash, box, rect, 960, 440, 130, 110);
        place(ui.talk, box, rect, 1100, 440, 150, 110);
        place(ui.attack, box, rect, 1088, 560, 162, 140);
        place(ui.go, box, rect, 1040, 16, 210, 78);
        refreshLabels();
        if (!stickPointer) resetKnob();
    }

    function resetKnob() {
        if (!ui.knob) return;
        ui.knob.style.left = "30%";
        ui.knob.style.top = "30%";
    }

    function refreshLabels() {
        if (!$gameParty || !window.MATH_slotSkill || !window.MATH_packStatus) return;
        [ui.s1, ui.s2, ui.s3].forEach(function(el, index) {
            const skill = window.MATH_slotSkill(index);
            el.textContent = skill ? skill.name : "技能" + (index + 1);
            const actor = $gameParty.leader();
            const ready = !!(skill && actor && actor.mp >= skill.mpCost);
            el.style.opacity = skill ? (ready ? "1" : "0.45") : "0.55";
        });
        const pack = window.MATH_packStatus();
        ui.pack.textContent = pack.name + "\n×" + pack.count;
        ui.pack.style.opacity = pack.count > 0 ? "1" : "0.55";
    }

    function tap(key) {
        latch[key] = Math.max(latch[key] || 0, 2);
        held[key] = true;
    }

    function clearHeld() {
        KEYS.forEach(function(key) { held[key] = false; });
        stickPointer = null;
        Object.keys(pressedButtons).forEach(function(id) { delete pressedButtons[id]; });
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
        const el = target && target.closest ? target.closest("[data-math-btn],[data-math-stick]") : null;
        if (!el || !root || root.style.display === "none") return "";
        if (el.dataset.mathStick) return "stick";
        return el.dataset.mathBtn || "";
    }

    function beginControl(name, id, point) {
        pressedButtons[id] = name;
        if (name === "stick") {
            stickPointer = id;
            moveStick(point);
            return;
        }
        if (name === "attack") tap("u");
        else if (name === "dash") { held.space = true; latch.space = Math.max(latch.space, 2); }
        else if (name === "talk" || name === "go") tap("ok");
        else if (name === "pack") { if (window.MATH_useHealthPack) window.MATH_useHealthPack(); }
        else if (name === "s0" || name === "s1" || name === "s2") {
            if (window.MATH_castHotbar) window.MATH_castHotbar(Number(name.slice(1)));
        }
    }

    function moveStick(point) {
        if (!ui.stick) return;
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
        if (name === "attack") held.u = false;
        if (name === "dash") held.space = false;
        if (name === "talk" || name === "go") held.ok = false;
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
        clearHeld();
        _mapStop.call(this);
    };

    const _mapStart = Scene_Map.prototype.start;
    Scene_Map.prototype.start = function() {
        _mapStart.call(this);
        ensureRoot();
        layout();
    };
})();
