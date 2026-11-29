/*:
 * @target MZ
 * @plugindesc 四個玩家技能的像素特效（pixelfx）
 * @author MATH ARPG
 * @help
 * 火匕首、傳送、冰霜、火盤在真正施放、飛行和命中（或到達）時播放像素特效。
 * 圖是 pixelfx 0.3.1（MIT）烤出來的逐格圖，遊戲裡不再每幀用 CPU 填像素。
 * 特效畫在地圖上，不接收點擊，所以不會擋住 iPad 按鈕、搖桿或答題視窗。
 */
(() => {
    "use strict";

    const MAX_EFFECTS = 14;
    const FOLLOW_FRAMES = 360;
    const HIT_GAP = 24;

    const CAST = {
        "Fire Dagger": { sheet: "spark", rotate: true },
        "Fire Disc": { sheet: "fireRing", rotate: false },
        "Snowflake": { sheet: "snow", rotate: false },
        "Teleportation": { sheet: "blinkOut", rotate: false, teleport: true }
    };

    const FOLLOW = {
        "Fire Dagger": { sheet: "daggerFly", end: "spark", endRotate: true },
        "Fire Disc": { sheet: "discFly", end: "spark", endRotate: true },
        "Snowflake": { sheet: "iceFly", end: "snow", endRotate: false }
    };

    const HIT_SHEET = {
        dagger: "spark",
        disc: "spark",
        ice: "iceSpark",
        teleport: "arcaneSpark"
    };

    const effects = [];
    const recentHits = [];
    const pending = [];
    const stats = { cast: {}, hit: {}, follow: {}, arrive: 0, shown: 0, ready: false };
    let sheets = null;
    let warned = false;

    function warn(error) {
        if (warned) return;
        warned = true;
        console.warn("像素特效暫停", error);
    }

    function kindOf(event) {
        if (!event || typeof event.event !== "function") return "";
        const data = event.event();
        if (!data) return "";
        const name = data.name || "";
        if (name === "Fire Dagger") return "dagger";
        if (name === "Fire Disc") return "disc";
        if (name === "Snowflake" || name === "Snowflake Explosion") return "ice";
        const match = /<dmg:\s*(.+?)>/i.exec(data.note || "");
        const dmg = match ? match[1].trim() : "";
        if (dmg === "Fire Dagger") return "dagger";
        if (dmg === "Fire Disc") return "disc";
        if (dmg === "Snowflake") return "ice";
        if (dmg === "Teleportation") return "teleport";
        return "";
    }

    function directionRadians(direction) {
        const deg = { 8: 0, 6: 90, 2: 180, 4: 270 }[direction];
        return ((deg === undefined ? 90 : deg) - 90) * Math.PI / 180;
    }

    function freezeAnchor(character) {
        return {
            x: character._realX,
            y: character._realY,
            shift: character.shiftY(),
            jump: character.jumpHeight()
        };
    }

    function screenOf(anchor) {
        if (anchor.character && !anchor.character._erased && anchor.character.screenX) {
            return { x: anchor.character.screenX(), y: anchor.character.screenY() };
        }
        const tw = $gameMap.tileWidth();
        const th = $gameMap.tileHeight();
        return {
            x: Math.floor($gameMap.adjustX(anchor.x) * tw + tw / 2),
            y: Math.floor($gameMap.adjustY(anchor.y) * th + th - (anchor.shift || 0) - (anchor.jump || 0))
        };
    }

    function tooSoon(key, x, y) {
        const now = Graphics.frameCount || 0;
        for (let i = recentHits.length - 1; i >= 0; i--) {
            if (now - recentHits[i].frame > HIT_GAP) recentHits.splice(i, 1);
        }
        return recentHits.some(function(hit) {
            return hit.key === key && Math.abs(hit.x - x) < 0.75 && Math.abs(hit.y - y) < 0.75;
        });
    }

    function rememberHit(key, x, y) {
        recentHits.push({ key: key, x: x, y: y, frame: Graphics.frameCount || 0 });
    }

    function layer() {
        const scene = SceneManager._scene;
        if (!scene || !(scene instanceof Scene_Map) || !scene._spriteset || !scene._spriteset._tilemap) return null;
        const set = scene._spriteset;
        if (set._mathPixelLayer && set._mathPixelLayer.parent === set._tilemap) return set._mathPixelLayer;
        const box = new PIXI.Container();
        box.z = 8;
        box.spriteId = 870000;
        box.interactive = false;
        box.interactiveChildren = false;
        set._tilemap.addChild(box);
        set._mathPixelLayer = box;
        return box;
    }

    function frameTextures(sheet) {
        if (sheet.textures) return sheet.textures;
        if (typeof ImageManager === "undefined") return null;
        const bitmap = ImageManager.loadPicture(sheet.file);
        if (!bitmap || !bitmap.isReady()) return null;
        if (bitmap.baseTexture) bitmap.baseTexture.scaleMode = PIXI.SCALE_MODES.NEAREST;
        const list = [];
        for (let i = 0; i < sheet.frames; i++) {
            const rect = new PIXI.Rectangle((i % sheet.cols) * sheet.w, Math.floor(i / sheet.cols) * sheet.h, sheet.w, sheet.h);
            const texture = new PIXI.Texture(bitmap.baseTexture, rect);
            list.push(texture);
        }
        sheet.textures = list;
        return list;
    }

    function removeEffect(fx) {
        const index = effects.indexOf(fx);
        if (index >= 0) effects.splice(index, 1);
        if (fx.sprite) {
            if (fx.sprite.parent) fx.sprite.parent.removeChild(fx.sprite);
            fx.sprite.destroy({ children: false, texture: false, baseTexture: false });
            fx.sprite = null;
        }
    }

    function clearEffects() {
        while (effects.length) removeEffect(effects[0]);
    }

    function playSheet(key, anchor, options) {
        if (!anchor) return null;
        if (!sheets) {
            if (pending.length < MAX_EFFECTS) pending.push({ key: key, anchor: anchor, options: options });
            return null;
        }
        if (!sheets[key]) return null;
        const sheet = sheets[key];
        const x = anchor.character ? anchor.character._realX : anchor.x;
        const y = anchor.character ? anchor.character._realY : anchor.y;
        if (!options.follow && tooSoon(key, x, y)) return null;
        if (!options.follow) rememberHit(key, x, y);
        while (effects.length >= MAX_EFFECTS) {
            const old = effects.filter(function(fx) { return !fx.follow; })[0] || effects[0];
            removeEffect(old);
        }
        const fx = {
            key: key,
            sheet: sheet,
            anchor: anchor.character ? anchor : {
                x: anchor.x,
                y: anchor.y,
                shift: anchor.shift || 0,
                jump: anchor.jump || 0
            },
            follow: options.follow || null,
            eventId: options.eventId || 0,
            endSheet: options.endSheet || "",
            endRotate: !!options.endRotate,
            rotate: !!options.rotate,
            angle: options.angle || 0,
            time: 0,
            age: 0,
            lastX: x,
            lastY: y,
            sprite: null,
            frames: null
        };
        effects.push(fx);
        return fx;
    }

    function onCast(name) {
        const spec = CAST[name];
        const player = $gamePlayer;
        if (!spec || !player) return;
        stats.cast[name] = (stats.cast[name] || 0) + 1;
        if (spec.teleport && $gameTemp) $gameTemp._mathPxTeleport = true;
        playSheet(spec.sheet, freezeAnchor(player), {
            rotate: spec.rotate,
            angle: directionRadians(player.direction())
        });
    }

    function onSpawned(eventId, templateId) {
        if (!$gameSwitches || !$gameSwitches.value(3) || !$gameVariables || !$dataTemplateMap) return;
        const cast = String($gameVariables.value(10) || "");
        const data = $dataTemplateMap.events[templateId];
        const spec = data && FOLLOW[data.name];
        if (!spec || cast !== data.name) return;
        const event = $gameMap.event(eventId);
        if (!event) return;
        stats.follow[data.name] = (stats.follow[data.name] || 0) + 1;
        playSheet(spec.sheet, { character: event }, {
            follow: event,
            eventId: eventId,
            endSheet: spec.end,
            endRotate: spec.endRotate,
            rotate: true,
            angle: directionRadians(event.direction())
        });
    }

    function noteHit(targetId, tags) {
        const text = Array.isArray(tags) ? tags.join(" ") : String(tags || "");
        if (text.indexOf("magicAttack") >= 0) {
            const sourceId = window.CollisionManager && CollisionManager.lastSourceEventId;
            const source = sourceId && $gameMap.event(sourceId);
            const kind = kindOf(source);
            if (!kind || !$gameMap) return;
            const victim = targetId === "player" || targetId === 0 ? null : $gameMap.event(targetId);
            if (!victim || victim === $gamePlayer) return;
            stats.hit[kind] = (stats.hit[kind] || 0) + 1;
            const angle = Math.atan2(victim._realY - source._realY, victim._realX - source._realX);
            playSheet(HIT_SHEET[kind], freezeAnchor(victim), { rotate: true, angle: angle });
            return;
        }
        if (text.indexOf("enemy") < 0) return;
        const projectile = $gameMap.event(Number(targetId));
        const kind = kindOf(projectile);
        if (!kind || kind === "teleport") return;
        stats.hit[kind] = (stats.hit[kind] || 0) + 1;
        playSheet(HIT_SHEET[kind], freezeAnchor(projectile), {
            rotate: HIT_SHEET[kind] !== "snow",
            angle: directionRadians(projectile.direction())
        });
    }

    function finishFollow(fx) {
        const event = fx.eventId && $gameMap ? $gameMap.event(fx.eventId) : null;
        const anchor = event && !event._erased ? freezeAnchor(event) : fx.anchor;
        const end = fx.endSheet;
        const angle = fx.angle;
        const rotate = fx.endRotate;
        removeEffect(fx);
        if (end) playSheet(end, anchor, { rotate: rotate, angle: angle });
    }

    function aimOf(fx, event) {
        const dx = event._realX - fx.lastX;
        const dy = event._realY - fx.lastY;
        fx.lastX = event._realX;
        fx.lastY = event._realY;
        if (dx * dx + dy * dy > 0.0004) return Math.atan2(dy, dx);
        if (event._hasRotationCapability && typeof event._rotation === "number") {
            return (event._rotation - 90) * Math.PI / 180;
        }
        return directionRadians(event.direction());
    }

    function updateEffects() {
        if (!effects.length || !$gameMap) return;
        const box = layer();
        const width = Graphics.width || 1280;
        const height = Graphics.height || 720;
        for (let i = effects.length - 1; i >= 0; i--) {
            const fx = effects[i];
            try {
                fx.age += 1;
                if (fx.follow) {
                    const event = $gameMap.event(fx.eventId);
                    if (!event || event._erased || event._pageIndex > 0 || fx.age > FOLLOW_FRAMES) {
                        finishFollow(fx);
                        continue;
                    }
                    fx.anchor = { character: event };
                    fx.angle = aimOf(fx, event);
                }
                if (!fx.frames) {
                    fx.frames = frameTextures(fx.sheet);
                    if (!fx.frames) {
                        const bitmap = ImageManager.loadPicture(fx.sheet.file);
                        if (bitmap && bitmap.isError()) removeEffect(fx);
                        continue;
                    }
                }
                if (!fx.sprite) {
                    if (!box) continue;
                    fx.sprite = new PIXI.Sprite(fx.frames[0]);
                    fx.sprite.anchor.set(fx.sheet.ox / fx.sheet.w, fx.sheet.oy / fx.sheet.h);
                    fx.sprite.scale.set(fx.sheet.scale || 1);
                    fx.sprite.interactive = false;
                    fx.sprite.roundPixels = true;
                    box.addChild(fx.sprite);
                } else if (box && fx.sprite.parent !== box) {
                    box.addChild(fx.sprite);
                }
                fx.time += 1 / 60;
                const index = Math.floor(fx.time * fx.sheet.fps);
                if (!fx.sheet.loop && index >= fx.sheet.frames) {
                    removeEffect(fx);
                    continue;
                }
                const frame = fx.sheet.loop ? index % fx.sheet.frames : index;
                fx.sprite.texture = fx.frames[frame];
                const point = screenOf(fx.anchor);
                fx.sprite.x = point.x;
                fx.sprite.y = point.y;
                fx.sprite.rotation = fx.rotate ? fx.angle : 0;
                fx.sprite.visible = point.x > -320 && point.y > -320 && point.x < width + 320 && point.y < height + 320;
                if (fx.sprite.visible) stats.shown += 1;
            } catch (error) {
                warn(error);
                removeEffect(fx);
            }
        }
    }

    const previousClear = ImageManager.clear;
    ImageManager.clear = function() {
        previousClear.call(this);
        if (!sheets) return;
        Object.keys(sheets).forEach(function(key) {
            sheets[key].textures = null;
            ImageManager.loadPicture(sheets[key].file);
        });
    };

    function loadManifest() {
        const xhr = new XMLHttpRequest();
        xhr.open("GET", "img/pictures/PixelFX/manifest.json");
        xhr.onload = function() {
            if (!xhr.responseText || xhr.responseText.charAt(0) !== "{") return;
            try {
                sheets = JSON.parse(xhr.responseText).sheets;
                stats.ready = true;
                Object.keys(sheets).forEach(function(key) {
                    ImageManager.loadPicture(sheets[key].file);
                });
                const queued = pending.splice(0, pending.length);
                queued.forEach(function(item) {
                    playSheet(item.key, item.anchor, item.options);
                });
            } catch (error) {
                warn(error);
            }
        };
        xhr.send();
    }

    const previousSwitch = Game_Switches.prototype.setValue;
    Game_Switches.prototype.setValue = function(switchId, value) {
        const rising = switchId === 3 && !!value && !this.value(switchId);
        previousSwitch.call(this, switchId, value);
        if (!rising || !$gameVariables || !$gamePlayer) return;
        const name = String($gameVariables.value(10) || "");
        if (!CAST[name]) return;
        try {
            onCast(name);
        } catch (error) {
            warn(error);
        }
    };

    const previousSpawn = Game_Map.prototype.spawnEvent;
    Game_Map.prototype.spawnEvent = function(templateId) {
        const eventId = previousSpawn.apply(this, arguments);
        if (!eventId) return eventId;
        try {
            onSpawned(eventId, templateId);
        } catch (error) {
            warn(error);
        }
        return eventId;
    };

    const previousSetup = Game_Map.prototype.setup;
    Game_Map.prototype.setup = function(mapId) {
        clearEffects();
        previousSetup.call(this, mapId);
    };

    const previousTeleport = Game_Character.prototype.teleportTo;
    Game_Character.prototype.teleportTo = function() {
        const armed = this === $gamePlayer && $gameTemp && $gameTemp._mathPxTeleport &&
            $gameVariables && String($gameVariables.value(10) || "") === "Teleportation";
        const result = previousTeleport.apply(this, arguments);
        if (!armed) return result;
        $gameTemp._mathPxTeleport = false;
        stats.arrive += 1;
        try {
            playSheet("blinkIn", freezeAnchor(this), { rotate: false, angle: 0 });
        } catch (error) {
            warn(error);
        }
        return result;
    };

    if (typeof window.checkCollide === "function") {
        const previousCollide = window.checkCollide;
        window.checkCollide = function(targetId, tags, cooldown, range) {
            const hit = previousCollide(targetId, tags, cooldown, range);
            if (hit) {
                try {
                    noteHit(targetId, tags);
                } catch (error) {
                    warn(error);
                }
            }
            return hit;
        };
    }

    const previousMapUpdate = Scene_Map.prototype.update;
    Scene_Map.prototype.update = function() {
        previousMapUpdate.call(this);
        updateEffects();
    };

    window.MATH_pixelFx = {
        active: function() { return effects.length; },
        stats: stats
    };

    loadManifest();
})();
