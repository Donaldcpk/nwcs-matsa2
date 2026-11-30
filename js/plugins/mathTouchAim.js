/*:
 * @target MZ
 * @plugindesc 觸控時技能與彈道跟角色面向；點鄰近 NPC 對話
 * @author MATH ARPG
 * @url https://github.com/Donaldcpk/math-arpg
 * @orderAfter mathTouch
 * @orderAfter Hendrix_Action_Engine
 * @help
 * 不靠 Utils.isMobileDevice()（iPadOS 常報 Macintosh）。
 * 最後指針是觸控，或 mathTouch 搖桿正在用，彈道與轉向跟角色面向。
 * 前方約 8 格內若有 <enemy>，會輕鎖最近的一個。
 * 桌面滑鼠仍跟游標。點鄰近行動鍵事件可對話，不改地圖事件。
 */
(() => {
    "use strict";

    const FRONT_RANGE = 8;
    const FACE_DX = [0, -1, 0, 1, -1, 0, 1, -1, 0, 1];
    const FACE_DY = [0, 1, 1, 1, 0, 0, 0, -1, -1, -1];
    const STICK = { x: 24, y: 376, w: 160, h: 160 };
    const SLOTS = [
        { x: 999.3, y: 606.3, w: 84.2, h: 82.8 },
        { x: 1082.1, y: 607.7, w: 84.2, h: 82.8 },
        { x: 1166.3, y: 606.3, w: 84.2, h: 82.8 },
        { x: 115.1, y: 606.3, w: 84.2, h: 82.8 },
        { x: 43.5, y: 544.6, w: 84.2, h: 82.8 }
    ];

    let lastPointerTouch = false;
    let lastTouchAt = 0;
    let inputWrapped = null;
    let startedTalkThisTap = false;

    function markTouch() {
        lastPointerTouch = true;
        lastTouchAt = Date.now();
    }

    function markMouse() {
        if (Date.now() < lastTouchAt + 600) return;
        lastPointerTouch = false;
    }

    document.addEventListener("touchstart", markTouch, true);
    document.addEventListener("touchend", markTouch, true);
    document.addEventListener("mousedown", markMouse, true);

    window.MATH_touchAiming = function() {
        if (typeof window.MATH_touchStickActive === "function" && window.MATH_touchStickActive()) {
            return true;
        }
        return lastPointerTouch;
    };

    function facingVector() {
        const d = $gamePlayer ? $gamePlayer.direction() : 2;
        const dx = FACE_DX[d] || 0;
        const dy = FACE_DY[d] || 0;
        const length = Math.hypot(dx, dy) || 1;
        return { x: dx / length, y: dy / length };
    }

    function enemyTags() {
        const cfg = window.sH_aimAssistConfig && window.sH_aimAssistConfig._mathOrig
            ? window.sH_aimAssistConfig._mathOrig()
            : (typeof _origAimConfig === "function" ? _origAimConfig() : null);
        const raw = (cfg && cfg.aimNotetags) || "enemy";
        return String(raw).split(",").map(function(tag) {
            return tag.trim().replace(/^</, "").replace(/>$/, "").trim().toLowerCase();
        }).filter(Boolean);
    }

    function noteHasTag(note, tags) {
        const text = String(note || "").toLowerCase();
        return tags.some(function(tag) {
            return text.indexOf("<" + tag + ">") >= 0 || text.indexOf("<" + tag + ":") >= 0;
        });
    }

    function nearestFrontEnemy(range) {
        if (!$gameMap || !$gamePlayer) return null;
        const face = facingVector();
        const tags = enemyTags();
        let best = null;
        let bestDistance = Infinity;
        const events = $gameMap.events();
        for (let i = 0; i < events.length; i++) {
            const event = events[i];
            if (!event || event._erased || !event.event()) continue;
            if (!noteHasTag(event.event().note, tags)) continue;
            const dx = event._realX - $gamePlayer._realX;
            const dy = event._realY - $gamePlayer._realY;
            const distance = Math.hypot(dx, dy);
            if (distance > range || distance < 0.05) continue;
            if (dx * face.x + dy * face.y < 0) continue;
            if (distance < bestDistance) {
                best = event;
                bestDistance = distance;
            }
        }
        return best;
    }

    function touchAimVector() {
        const target = nearestFrontEnemy(FRONT_RANGE);
        if (target) {
            const dx = target._realX - $gamePlayer._realX;
            const dy = target._realY - $gamePlayer._realY;
            const length = Math.hypot(dx, dy) || 1;
            return { x: dx / length, y: dy / length };
        }
        return facingVector();
    }

    let _origAimConfig = null;
    function wrappedAimConfig() {
        const cfg = typeof _origAimConfig === "function" ? (_origAimConfig() || {}) : {};
        if (!window.MATH_touchAiming || !window.MATH_touchAiming()) return cfg;
        return Object.assign({}, cfg, {
            aimEnabled: true,
            aimType: "nearby",
            aimNotetags: cfg.aimNotetags || "enemy",
            aimRange: Number(cfg.aimRange) > 0 ? Number(cfg.aimRange) : FRONT_RANGE
        });
    }
    wrappedAimConfig._mathTouchAim = true;
    Object.defineProperty(wrappedAimConfig, "_mathOrig", {
        get() { return _origAimConfig; }
    });

    function installAimConfigHook() {
        try {
            const desc = Object.getOwnPropertyDescriptor(window, "sH_aimAssistConfig");
            if (desc && desc.get === undefined && desc.set === undefined && typeof desc.value === "function") {
                if (desc.value._mathTouchAim) return;
                _origAimConfig = desc.value;
            }
            if (desc && desc.get && desc.get._mathTouchAim) return;
            const current = window.sH_aimAssistConfig;
            if (typeof current === "function" && !current._mathTouchAim) {
                _origAimConfig = current;
            }
            Object.defineProperty(window, "sH_aimAssistConfig", {
                configurable: true,
                enumerable: true,
                get() { return wrappedAimConfig; },
                set(fn) {
                    if (fn && fn._mathTouchAim) return;
                    _origAimConfig = fn;
                }
            });
            Object.defineProperty(Object.getOwnPropertyDescriptor(window, "sH_aimAssistConfig").get, "_mathTouchAim", {
                value: true
            });
        } catch (e) {
            if (typeof window.sH_aimAssistConfig === "function" && !window.sH_aimAssistConfig._mathTouchAim) {
                _origAimConfig = window.sH_aimAssistConfig;
                window.sH_aimAssistConfig = wrappedAimConfig;
            }
        }
    }

    function installInputHook() {
        const current = window.checkGamepadInput;
        if (typeof current === "function" && current._mathTouchAim) return;
        const prev = current;
        const wrapped = function() {
            if (window.MATH_touchAiming && window.MATH_touchAiming() && $gamePlayer && $gameMap) {
                return touchAimVector();
            }
            return prev ? prev.apply(this, arguments) : null;
        };
        wrapped._mathTouchAim = true;
        window.checkGamepadInput = wrapped;
        inputWrapped = wrapped;
    }

    function installHooks() {
        installAimConfigHook();
        installInputHook();
    }

    const _isDatabaseLoaded = DataManager.isDatabaseLoaded;
    DataManager.isDatabaseLoaded = function() {
        const ready = _isDatabaseLoaded.call(this);
        if (ready) installHooks();
        return ready;
    };

    function pointInBox(px, py, box) {
        return px >= box.x && py >= box.y && px <= box.x + box.w && py <= box.y + box.h;
    }

    function hudBlocksTalk(px, py) {
        if (pointInBox(px, py, STICK)) return true;
        for (let i = 0; i < SLOTS.length; i++) {
            const slot = SLOTS[i];
            const pad = 6;
            if (pointInBox(px, py, { x: slot.x - pad, y: slot.y - pad, w: slot.w + pad * 2, h: slot.h + pad * 2 })) {
                return true;
            }
        }
        const scene = SceneManager._scene;
        if (scene && scene._menuButton && scene._menuButton.visible) {
            const btn = scene._menuButton;
            if (px >= btn.x && px <= btn.x + btn.width && py >= btn.y && py <= btn.y + btn.height) {
                return true;
            }
        }
        return false;
    }

    function playerEventDistance(event) {
        const dx = Math.abs($gameMap.deltaX(event.x, $gamePlayer.x));
        const dy = Math.abs($gameMap.deltaY(event.y, $gamePlayer.y));
        return Math.max(dx, dy);
    }

    function hasCounterBetween(event) {
        const dx = $gameMap.deltaX(event.x, $gamePlayer.x);
        const dy = $gameMap.deltaY(event.y, $gamePlayer.y);
        if (Math.abs(dx) + Math.abs(dy) !== 2) return false;
        if (dx !== 0 && dy !== 0) return false;
        const midX = $gameMap.roundX($gamePlayer.x + Math.sign(dx));
        const midY = $gameMap.roundY($gamePlayer.y + Math.sign(dy));
        return $gameMap.isCounter(midX, midY);
    }

    function eventUnderTouch(event, mapX, mapY, touchX, touchY) {
        const tx = Math.round(mapX);
        const ty = Math.round(mapY);
        if (Math.abs($gameMap.deltaX(event.x, tx)) <= 1 && Math.abs($gameMap.deltaY(event.y, ty)) <= 1) {
            return true;
        }
        if (typeof event.screenX === "function" && typeof event.hitboxData === "function") {
            try {
                const hitbox = event.hitboxData();
                const left = event.screenX() - $gameMap.tileWidth() / 2 + (hitbox.offsetX || 0);
                const top = event.screenY() - $gameMap.tileHeight() + (hitbox.offsetY || 0);
                const right = left + (hitbox.width || 1) * $gameMap.tileWidth();
                const bottom = top + (hitbox.height || 1) * $gameMap.tileHeight();
                if (touchX >= left && touchX <= right && touchY >= top && touchY <= bottom) {
                    return true;
                }
            } catch (e) { /* no hitbox */ }
        }
        return false;
    }

    function isTalkableEvent(event) {
        if (!event || event._erased || !event.event() || !event.page()) return false;
        if (event._trigger !== 0) return false;
        const note = event.event().note || "";
        if (/<enemy\b/i.test(note) || /<boss\b/i.test(note)) return false;
        const list = event.list();
        if (!list || !list.length) return false;
        return list.some(function(cmd) { return cmd && cmd.code && cmd.code !== 0; });
    }

    function tryTalkByTouch() {
        if (startedTalkThisTap) return;
        if (!(window.MATH_touchAiming && window.MATH_touchAiming())) return;
        if (!$gameMap || !$gamePlayer || !$gameTemp) return;
        const scene = SceneManager._scene;
        if (!scene || !(scene instanceof Scene_Map) || !scene.isActive()) return;
        if ($gameMessage.isBusy() || $gameMap.isEventRunning()) return;
        if (!$gamePlayer.canMove || !$gamePlayer.canMove()) return;
        const touchX = TouchInput.x;
        const touchY = TouchInput.y;
        if (hudBlocksTalk(touchX, touchY)) return;
        const mapX = $gameMap.canvasToMapX(touchX);
        const mapY = $gameMap.canvasToMapY(touchY);
        let best = null;
        let bestScore = Infinity;
        const events = $gameMap.events();
        for (let i = 0; i < events.length; i++) {
            const event = events[i];
            if (!isTalkableEvent(event)) continue;
            if (!eventUnderTouch(event, mapX, mapY, touchX, touchY)) continue;
            const distance = playerEventDistance(event);
            if (distance > 1 && !(distance === 2 && hasCounterBetween(event))) continue;
            const tapDx = $gameMap.deltaX(event.x, Math.round(mapX));
            const tapDy = $gameMap.deltaY(event.y, Math.round(mapY));
            const score = distance * 10 + Math.abs(tapDx) + Math.abs(tapDy);
            if (score < bestScore) {
                best = event;
                bestScore = score;
            }
        }
        if (!best) return;
        startedTalkThisTap = true;
        $gameTemp.clearDestination();
        $gamePlayer.turnTowardCharacter(best);
        best.start();
    }

    const _touchUpdate = Scene_Map.prototype.update;
    Scene_Map.prototype.update = function() {
        installHooks();
        if (inputWrapped && window.checkGamepadInput !== inputWrapped) {
            installInputHook();
        }
        startedTalkThisTap = false;
        if (TouchInput.isTriggered()) tryTalkByTouch();
        _touchUpdate.call(this);
    };

    const _mapStart = Scene_Map.prototype.start;
    Scene_Map.prototype.start = function() {
        _mapStart.call(this);
        installHooks();
    };

    installHooks();
})();
