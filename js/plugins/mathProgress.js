/*:
 * @target MZ
 * @plugindesc 學堂、答題獎勳、倒下重生、頭頂血量
 * @author MATH ARPG
 * @url https://github.com/Donaldcpk/math-arpg
 * @help
 * 學堂四拍、答題金幣經驗、倒下送回入口、頭頂等級和血量。
 * 不打怪給經驗，不打怪給金幣。
 */
(() => {
    "use strict";

    const GRADE_VAR = 79;
    const FEEDBACK_VAR = 81;
    const GOLD_VAR = 82;
    const STREAK_VAR = 83;
    const PACK_ITEM = 7;
    const LONG_SWORD = 2;

    const LESSONS = [
        { id: 2, name: "火匕首", mp: 15, slot: "Skill 1", key: "q", pad: "R1", cast: "Fire Dagger",
            what: "火匕首會朝前方射出火匕首。想拉開距離時用。消耗 15 MP。" },
        { id: 11, name: "傳送", mp: 15, slot: "Skill 2", key: "c", pad: "R2", cast: "Teleportation",
            what: "傳送會朝你正在走的方向瞬移。被圍住時用。消耗 15 MP。" },
        { id: 5, name: "冰霜", mp: 20, slot: "Skill 3", key: "f", pad: "L1", cast: "Snowflake",
            what: "冰霜會射出一顆慢速冰花，碰到就炸開。消耗 20 MP。" },
        { id: 3, name: "火盤", mp: 20, slot: "Skill 1", key: "q", pad: "R1", cast: "Fire Disc",
            what: "火盤會向前飛再飛回來。快捷欄只有三格，這招會換進第 1 格。消耗 20 MP。" }
    ];

    const MAP_CHAPTERS = {
        1: ["1A01", "2A01", "3A01", "4A01", "5A01", "601"],
        4: ["1A02", "2A02", "3A02", "4A02", "5A02", "602"],
        5: ["1A03", "2A03", "3A03", "4A03", "5A04", "603"],
        6: ["1A05", "2A04", "3A04", "4A04", "5A05", "604"],
        7: ["1A04", "2A05", "3A05", "4A05", "5A06", "601"]
    };

    const ENTRANCES = {
        1: [[16, 22], [16, 21], [15, 22]],
        4: [[16, 20], [16, 21], [15, 20]],
        5: [[16, 25], [16, 24], [15, 25]],
        6: [[16, 20], [16, 21], [17, 20]],
        7: [[16, 22], [16, 21], [15, 22]],
        69: [[15, 24], [14, 23], [16, 18], [23, 4]]
    };

    function sys() {
        if (!$gameSystem._mathProgress) {
            $gameSystem._mathProgress = {
                streak: 0,
                cleared: {},
                lessons: {},
                schoolVisit: 0,
                practice: { gold: 0, xp: 0 },
                mainPaid: {}
            };
        }
        return $gameSystem._mathProgress;
    }

    function encodeTopic(chapter) {
        const book = /^(\d)([AB])(\d{2})$/.exec(chapter || "");
        if (book) return Number(book[1]) * 1000 + (book[2] === "B" ? 100 : 0) + Number(book[3]);
        const senior = /^6(\d{2})$/.exec(chapter || "");
        if (senior) return 6000 + Number(senior[1]);
        return 0;
    }

    function gradeIndex() {
        const grade = Number($gameVariables.value(GRADE_VAR)) || 0;
        if (grade < 1 || grade > 6) return 0;
        return grade - 1;
    }

    function chapterForMap(mapId) {
        const row = MAP_CHAPTERS[mapId];
        if (!row) return "";
        return row[gradeIndex()] || row[0];
    }

    function mainCountVar(mapId) {
        return { 1: 41, 4: 42, 5: 43, 6: 44, 7: 45 }[mapId] || 0;
    }

    function layer() {
        return Number($gameVariables.value(990)) || 1;
    }

    window.MATH_prepareMapQuiz = function() {
        const mapId = $gameMap.mapId();
        const chapter = chapterForMap(mapId);
        if (chapter) $gameVariables.setValue(980, encodeTopic(chapter));
        $gameVariables.setValue(989, 1);
        const countVar = mainCountVar(mapId);
        const count = countVar ? Number($gameVariables.value(countVar)) || 0 : 0;
        $gameVariables.setValue(990, count >= 3 ? 2 : 1);
        $gameTemp._mathQuizKind = "main";
    };

    window.MATH_preparePracticeQuiz = function(layerId) {
        const grade = Number($gameVariables.value(GRADE_VAR)) || 1;
        const row = MAP_CHAPTERS[1];
        const chapter = row[Math.max(0, Math.min(5, grade - 1))];
        $gameVariables.setValue(980, encodeTopic(chapter));
        $gameVariables.setValue(989, 1);
        $gameVariables.setValue(990, layerId || 1);
        $gameTemp._mathQuizKind = "practice";
    };

    function showLines(lines) {
        lines.forEach(function(line) { $gameMessage.add(line); });
    }

    function nearDummy() {
        if ($gameMap.mapId() !== 69) return false;
        return Math.abs($gamePlayer.x - 18) + Math.abs($gamePlayer.y - 16) <= 6;
    }

    function pushHotbar(slotName, skillId) {
        const interp = $gameMap && $gameMap._interpreter ? $gameMap._interpreter : {};
        PluginManager.callCommand(interp, "Hendrix_HUD_Designer", "HotbarPushPush", {
            Name: slotName,
            skillId: String(skillId),
            itemId: "0",
            weaponId: "0",
            armorId: "0"
        });
        sys().equipped = sys().equipped || {};
        sys().equipped[slotName] = skillId;
        const ids = { "Skill 1": 1791359613814, "Skill 2": 1791359681931, "Skill 3": 1791359696384 };
        if (ids[slotName]) rememberSkillSlot(ids[slotName], skillId);
    }

    function lessonAvailable() {
        const state = sys();
        if (!state.lessons[2]) return LESSONS[0];
        if (!state.lessons[11]) return LESSONS[1];
        if (!state.lessons[5]) return state.schoolVisit >= 2 ? LESSONS[2] : null;
        if (!state.lessons[3]) return state.cleared[5] && state.schoolVisit >= 3 ? LESSONS[3] : null;
        return null;
    }

    function blockedReason() {
        const state = sys();
        if (!state.lessons[5] && state.schoolVisit < 2) return "今天先上到這裡。下次再進村，來學冰霜。";
        if (!state.lessons[3] && !state.cleared[5]) return "清完試煉門廳再回來，才教火盤。";
        if (!state.lessons[3]) return "離開村子再進來，才教下一課。";
        return "四課都上完了。按 Tab 或手掣圓形（○），先選格子再選技能。換上之後會留著。";
    }

    window.MATH_schoolInteract = function(interpreter) {
        const state = sys();
        if (!Number($gameVariables.value(GRADE_VAR))) {
            $gameMessage.add("學堂要先選年級。選好之後，五張主線會換成那個年級的題。");
            $gameMessage.setChoices(["中一", "中二", "中三", "中四", "中五", "中六"], 0, -1);
            $gameMessage.setChoiceCallback(function(n) {
                $gameVariables.setValue(GRADE_VAR, n + 1);
            });
            if (interpreter) interpreter.setWaitMode("message");
            return;
        }
        if (state.step && state.step.phase) {
            $gameMessage.add("這一課還沒做完。照剛才那一步做。");
            if (interpreter) interpreter.setWaitMode("message");
            return;
        }
        const lesson = lessonAvailable();
        if (!lesson) {
            $gameMessage.add(blockedReason());
            if (interpreter) interpreter.setWaitMode("message");
            return;
        }
        state.step = { lesson: lesson.id, phase: "explain" };
        $gameMessage.add(lesson.what);
        $gameMessage.add("再按我一次，我就教你學會。");
        if (interpreter) interpreter.setWaitMode("message");
    };

    function advanceSchoolTalk() {
        const state = sys();
        const step = state.step;
        if (!step) return false;
        const lesson = LESSONS.filter(function(row) { return row.id === step.lesson; })[0];
        if (!lesson) return false;
        if ($gameMessage.isBusy()) return false;
        if (step.phase === "explain") {
            const actor = $gameParty.leader();
            if (actor && !actor.isLearnedSkill(lesson.id)) actor.learnSkill(lesson.id);
            step.phase = "learned";
            $gameMessage.add("你學會了" + lesson.name + "。還沒放進快捷欄，按鍵還不會放。");
            return true;
        }
        if (step.phase === "learned") {
            step.phase = "equip";
            $gameMessage.add("先把這句話關掉。再按 Tab，或手掣圓形（○）。");
            $gameMessage.add("先選 " + lesson.key.toUpperCase() + "／" + lesson.pad + "，再選" + lesson.name + "。放進去會留著。");
            return true;
        }
        return false;
    }

    const HOTBAR_SLOTS = [
        { id: 1791359613814, name: "Skill 1", label: "Q／R1", key: "q" },
        { id: 1791359681931, name: "Skill 2", label: "C／R2", key: "c" },
        { id: 1791359696384, name: "Skill 3", label: "F／L1", key: "f" }
    ];

    function learnedCombatSkills() {
        const actor = $gameParty.leader();
        if (!actor) return [];
        return actor.skills().filter(function(skill) {
            return skill && skill.id > 1 && skill.occasion !== 3;
        });
    }

    function circlePressed() {
        let down = false;
        if (Input.isTriggered("hud_adjust_hotbar")) down = true;
        const pads = navigator.getGamepads ? navigator.getGamepads() : null;
        if (pads) {
            for (let i = 0; i < pads.length; i++) {
                const pad = pads[i];
                if (pad && pad.buttons && pad.buttons[1] && pad.buttons[1].pressed) down = true;
            }
        }
        const was = !!($gameTemp && $gameTemp._mathCircleWasDown);
        if ($gameTemp) $gameTemp._mathCircleWasDown = down;
        return down && !was;
    }

    function canOpenHotbar() {
        if (!$gameParty || !$gameParty.leader()) return false;
        if ($gameMessage && $gameMessage.isBusy()) return false;
        if ($gameMap && $gameMap.isEventRunning && $gameMap.isEventRunning()) return false;
        if (!$gameTemp) return false;
        if ($gameTemp._mathHotbarPick) return false;
        return true;
    }

    function assignSkillToSlot(slot, skillId) {
        const interp = ($gameMap && $gameMap._interpreter) || {};
        PluginManager.callCommand(interp, "Hendrix_HUD_Designer", "HotbarPushPush", {
            Name: slot.name,
            skillId: String(skillId),
            itemId: "0",
            weaponId: "0",
            armorId: "0"
        });
        const bar = window.HendrixHUDHotbar;
        if (bar && typeof bar.setSlotData === "function") bar.setSlotData(slot.id, "skill", skillId);
        rememberSkillSlot(slot.id, skillId);
        const state = sys();
        const step = state.step;
        const lesson = step && LESSONS.filter(function(row) { return row.id === step.lesson; })[0];
        if (step && step.phase === "equip" && lesson && slot.name === lesson.slot && skillId === lesson.id) {
            step.phase = "dry";
            const actor = $gameParty.leader();
            if (actor) actor.setMp(0);
            return lesson.name + "已放進 " + slot.label + "。我先把魔力清空。按 " + lesson.key.toUpperCase() + "，會放不出來。";
        }
        if (step && step.phase === "equip" && lesson) {
            return "已放進 " + slot.label + "，會留著。這一課請改放到 " + lesson.key.toUpperCase() + "／" + lesson.pad + "。";
        }
        return ($dataSkills[skillId] ? $dataSkills[skillId].name : "技能") + "已放進 " + slot.label + "。這一格會留著。";
    }

    function openHotbarChooser() {
        const skills = learnedCombatSkills();
        if (!skills.length) {
            $gameMessage.add("還沒學會可以放的技能。先去學堂。");
            return;
        }
        $gameTemp._mathHotbarSkills = skills.map(function(skill) { return skill.id; });
        $gameMessage.add("放進哪一格？放好會留著。");
        $gameMessage.setChoices(["Q／R1", "C／R2", "F／L1", "取消"], 0, 3);
        $gameMessage.setChoiceCallback(function(n) {
            $gameTemp._mathHotbarPick = { step: "slot", n: n };
        });
    }

    function pollHotbar() {
        const open = circlePressed() || Input.isTriggered("tab");
        if (open && canOpenHotbar()) openHotbarChooser();
        const pick = $gameTemp && $gameTemp._mathHotbarPick;
        if (!pick || ($gameMessage && $gameMessage.isBusy())) return;
        $gameTemp._mathHotbarPick = null;
        if (pick.step === "slot") {
            if (pick.n < 0 || pick.n > 2) return;
            $gameTemp._mathHotbarSlot = pick.n;
            const skills = learnedCombatSkills();
            $gameTemp._mathHotbarSkills = skills.map(function(skill) { return skill.id; });
            const labels = skills.map(function(skill) { return skill.name; });
            labels.push("返回");
            $gameMessage.add("放哪一個技能？");
            $gameMessage.setChoices(labels, 0, labels.length - 1);
            $gameMessage.setChoiceCallback(function(n) {
                $gameTemp._mathHotbarPick = { step: "skill", n: n };
            });
            return;
        }
        const ids = $gameTemp._mathHotbarSkills || [];
        if (pick.n < 0 || pick.n >= ids.length) {
            openHotbarChooser();
            return;
        }
        const slot = HOTBAR_SLOTS[$gameTemp._mathHotbarSlot];
        if (!slot) return;
        $gameMessage.add(assignSkillToSlot(slot, ids[pick.n]));
    }

    function onDryCast() {
        const state = sys();
        const step = state.step;
        if (!step || step.phase !== "dry") return;
        const lesson = LESSONS.filter(function(row) { return row.id === step.lesson; })[0];
        if (!Input.isTriggered(lesson.key)) return;
        const actor = $gameParty.leader();
        if (actor) actor.setMp(actor.mmp);
        $gameSwitches.setValue(3, false);
        $gameVariables.setValue(10, 0);
        step.phase = "cast";
        step.ignoreUntil = Graphics.frameCount + 45;
        $gameMessage.add("魔力不夠，所以放不出來。魔力補滿了。走到假人旁邊，再按 " + lesson.key.toUpperCase() + "。");
    }

    function noteCastSuccess() {
        const state = sys();
        const step = state.step;
        if (!step || step.phase !== "cast") return;
        if (Graphics.frameCount <= (step.ignoreUntil || 0)) return;
        const lesson = LESSONS.filter(function(row) { return row.id === step.lesson; })[0];
        if ($gameTemp._mathCastName !== lesson.cast) return;
        $gameTemp._mathCastName = "";
        if (!nearDummy()) return;
        if (state.lessons[lesson.id]) return;
        state.lessons[lesson.id] = true;
        state.step = null;
        $gameParty.gainGold(20);
        $gameMessage.add(lesson.name + "施放成功。這一課結業，得到 20 金。不能重刷。");
        if (lesson.id === 2) $gameSwitches.setValue(47, true);
    }

    window.MATH_onQuizResult = function(correct) {
        const state = sys();
        const kind = $gameTemp._mathQuizKind || "main";
        const mapId = $gameMap.mapId();
        if (!correct) {
            state.streak = 0;
            const line = $gameTemp._mzqExplain || "看過正解不算通過。換一題再答對才算。";
            $gameVariables.setValue(FEEDBACK_VAR, line);
            $gameVariables.setValue(GOLD_VAR, "");
            $gameVariables.setValue(STREAK_VAR, "");
            return;
        }
        state.streak += 1;
        let gold = 0;
        let xp = 0;
        if (kind === "practice") {
            const bonus = Math.min(2, Math.max(0, state.streak - 1));
            gold = state.practice.gold < 8 ? 3 + bonus : 0;
            xp = state.practice.xp < 5 ? 15 : 0;
            if (gold) state.practice.gold += 1;
            if (xp) state.practice.xp += 1;
        } else {
            const key = mapId + ":" + (Number($gameVariables.value(992)) || 0);
            const countVar = mainCountVar(mapId);
            const count = countVar ? Number($gameVariables.value(countVar)) || 0 : 0;
            const high = count < 3 && !state.mainPaid[mapId + "#" + count];
            if (high) {
                state.mainPaid[mapId + "#" + count] = true;
                const bonus = state.streak >= 3 ? 8 : state.streak === 2 ? 4 : 0;
                gold = 8 + bonus;
                xp = 40;
            } else if (layer() >= 2) {
                gold = 3 + Math.min(2, Math.max(0, state.streak - 1));
                xp = 15;
            }
        }
        if (gold) $gameParty.gainGold(gold);
        if (xp && $gameParty.leader()) $gameParty.leader().gainExp(xp);
        $gameVariables.setValue(GOLD_VAR, gold ? "+" + gold + " 金" : "這題不再給金");
        $gameVariables.setValue(STREAK_VAR, state.streak >= 2 ? "連對 " + Math.min(state.streak, 3) : "");
        $gameVariables.setValue(FEEDBACK_VAR, "");
    };

    function pageHasComment(ev, tag) {
        const page = ev.page && ev.page();
        if (!page || !page.list) return false;
        return page.list.some(function(command) {
            return (command.code === 108 || command.code === 408) &&
                String(command.parameters[0] || "").indexOf(tag) >= 0;
        });
    }

    function storedEnemyHp(ev) {
        const key = ev.hpStorageId || ("Map" + $gameMap.mapId() + "_Event" + ev._eventId + "_HP");
        if ($gameVariables._data[key] != null && $gameVariables._data[key] !== "") {
            return Number($gameVariables._data[key]);
        }
        const scene = SceneManager._scene;
        const bars = scene && scene._spriteset && scene._spriteset._eventHpBars;
        if (!bars) return null;
        const bar = bars.filter(function(hp) { return hp._event === ev; })[0];
        if (!bar) return null;
        if (bar._rewardsAwarded) return 0;
        if (typeof bar.targetHp === "number" && bar.targetHp <= 0) return 0;
        return null;
    }

    window.MATH_requiredEnemiesLeft = function() {
        if (!$gameMap || !$gameMap.events) return 0;
        return $gameMap.events().filter(function(ev) {
            if (!ev || ev._erased || typeof ev.event !== "function") return false;
            const data = ev.event();
            if (!data) return false;
            const note = data.note || "";
            if (note.indexOf("<enemy>") < 0) return false;
            if (note.indexOf("<boss>") >= 0 || note.indexOf("<optional>") >= 0) return false;
            if (pageHasComment(ev, "<death>")) return false;
            const hp = storedEnemyHp(ev);
            if (hp != null && hp <= 0) return false;
            return true;
        }).length;
    };

    window.MATH_onMapClear = function() {
        const mapId = $gameMap.mapId();
        const state = sys();
        if (state.cleared[mapId]) return;
        const countVar = mainCountVar(mapId);
        if (!countVar || Number($gameVariables.value(countVar)) < 3) return;
        if (MATH_requiredEnemiesLeft() > 0) return;
        state.cleared[mapId] = true;
        $gameParty.gainGold(10);
        if ($gameParty.leader()) $gameParty.leader().gainExp(80);
        $gameMessage.add("這張圖清完了。得到 10 金、80 經驗。每張圖只算一次。");
    };

    function tileFree(x, y) {
        if (!$gameMap.isValid(x, y) || !$gameMap.isPassable(x, y, 2)) return false;
        return !$gameMap.eventsXy(x, y).some(function(ev) {
            const page = ev.page();
            return page && page.priorityType === 1 && !page.through;
        });
    }

    function respawnSpot() {
        const list = ENTRANCES[$gameMap.mapId()] || [[$gamePlayer.x, $gamePlayer.y]];
        for (let i = 0; i < list.length; i++) {
            if (tileFree(list[i][0], list[i][1])) return list[i];
        }
        return list[0];
    }

    function respawnIfDead() {
        const actor = $gameParty.leader();
        if (!actor || !actor.isDead() || $gameTemp._mathRespawning) return;
        $gameTemp._mathRespawning = true;
        const spot = respawnSpot();
        actor.removeState(1);
        actor.setHp(Math.max(1, Math.floor(actor.mhp / 2)));
        $gamePlayer.reserveTransfer($gameMap.mapId(), spot[0], spot[1], 2, 0);
        $gameTemp._mathInvulnUntil = Graphics.frameCount + 180;
        $gameMessage.add("你倒下了。回到這張圖的入口，血量回到一半。");
        $gameMessage.add("答過的題、打倒的怪和道具都還在。");
    }

    const _gainHp = Game_Actor.prototype.gainHp;
    Game_Actor.prototype.gainHp = function(value) {
        const leader = $gameParty.leader();
        const spawnGuard = $gameTemp && Graphics.frameCount < ($gameTemp._mathInvulnUntil || 0) && this === leader;
        if (value < 0 && spawnGuard) return;
        _gainHp.call(this, value);
    };

    const _changeExp = Game_Actor.prototype.changeExp;
    Game_Actor.prototype.changeExp = function(exp, show) {
        const before = this._level;
        _changeExp.call(this, exp, show);
        if (this._level > before) {
            this._hp = this.mhp;
            this.refresh();
        }
    };

    const _setSwitch = Game_Switches.prototype.setValue;
    Game_Switches.prototype.setValue = function(switchId, value) {
        if (switchId === 3 && value && $gameVariables) {
            $gameTemp._mathCastName = $gameVariables.value(10);
        }
        _setSwitch.call(this, switchId, value);
    };

    function skillSlotIds() {
        return [1791359613814, 1791359681931, 1791359696384];
    }

    function rememberSkillSlot(id, dataId) {
        if (!$gameSystem || !dataId) return;
        if (!$gameSystem._mathSkillSlots) $gameSystem._mathSkillSlots = {};
        $gameSystem._mathSkillSlots[id] = dataId;
    }

    function lockSkillSlots() {
        const bar = window.HendrixHUDHotbar;
        if (!bar || bar._mathSlotLock || typeof bar.setSlotData !== "function") return;
        bar._mathSlotLock = true;
        const orig = bar.setSlotData.bind(bar);
        bar.setSlotData = function(id, type, dataId) {
            const slot = (this._slots || []).filter(function(row) { return row.id === id; })[0];
            const skillSlot = slot && (slot.behavior === "skill_only" || skillSlotIds().indexOf(id) >= 0);
            const clearing = type == null || type === "" || !Number(dataId);
            if (skillSlot && clearing) {
                const kept = ($gameSystem && $gameSystem._mathSkillSlots && $gameSystem._mathSkillSlots[id]) || 0;
                if (kept) return orig(id, "skill", kept);
            }
            const out = orig(id, type, dataId);
            if (skillSlot && type === "skill" && Number(dataId)) rememberSkillSlot(id, Number(dataId));
            return out;
        };
    }

    function restoreSkillSlots() {
        lockSkillSlots();
        const bar = window.HendrixHUDHotbar;
        const kept = $gameSystem && $gameSystem._mathSkillSlots;
        if (!bar || !kept || typeof bar.getSlotData !== "function") return;
        Object.keys(kept).forEach(function(id) {
            const current = bar.getSlotData(Number(id));
            if (!current || current.type !== "skill" || !current.dataId) {
                bar.setSlotData(Number(id), "skill", kept[id]);
            }
        });
    }

    const _setupMap = Game_Map.prototype.setup;
    Game_Map.prototype.setup = function(mapId) {
        const previous = this._mapId;
        _setupMap.call(this, mapId);
        $gameTemp._mathRespawning = false;
        if (mapId === 69 && previous !== 69) {
            sys().schoolVisit += 1;
            sys().practice = { gold: 0, xp: 0 };
        }
        restoreSkillSlots();
    };

    const _sceneUpdate = Scene_Map.prototype.update;
    Scene_Map.prototype.update = function() {
        pollHotbar();
        onDryCast();
        if ($gameTemp && $gameTemp._mathRespawning && $gamePlayer && !$gamePlayer.isTransferring()) {
            $gameTemp._mathRespawning = false;
        }
        respawnIfDead();
        _sceneUpdate.call(this);
        if ($gameSwitches && $gameSwitches.value(3)) noteCastSuccess();
        advanceSchoolTalk();
        updateBossReadout();
        updateDoorProgress();
    };

    const _doBuy = Scene_Shop.prototype.doBuy;
    Scene_Shop.prototype.doBuy = function(number) {
        const item = this._item;
        _doBuy.call(this, number);
        if (item && item.id === PACK_ITEM && !$gameSystem._mathToldPack) {
            $gameSystem._mathToldPack = true;
            $gameMessage.add("帶在身上，按 G 使用。");
        }
    };

    const _setInitialHp = Game_Event.prototype.setInitialHp;
    Game_Event.prototype.setInitialHp = function() {
        const note = this.event() && this.event().note ? this.event().note : "";
        const had = this.hpStorageId && $gameVariables._data[this.hpStorageId] > 0;
        _setInitialHp.call(this);
        if (/<boss>/i.test(note)) {
            this._hideHpBar = true;
            const lv = /<lv:\s*(\d+)/i.exec(note);
            this._mathLevel = lv ? Number(lv[1]) : 8;
            return;
        }
        const lv = /<lv:\s*(\d+)/i.exec(note);
        const level = lv ? Number(lv[1]) : 1;
        this._mathLevel = level;
        if (had || level <= 1) return;
        const mult = 1 + 0.2 * (level - 1);
        if (this._maxHp) this._maxHp = Math.round(this._maxHp * mult);
        if (this.PRmhp) this.PRmhp = Math.round(this.PRmhp * mult);
        if (this.hpStorageId && $gameVariables._data[this.hpStorageId]) {
            $gameVariables._data[this.hpStorageId] = Math.round($gameVariables._data[this.hpStorageId] * mult);
        }
    };

    function drawLabel(sprite, text, width, height) {
        const bitmap = sprite.bitmap;
        bitmap.clear();
        bitmap.fontSize = 14;
        bitmap.outlineWidth = 3;
        bitmap.outlineColor = "#000000";
        bitmap.textColor = "#ffffff";
        bitmap.drawText(text, 0, 0, width, height, "center");
    }

    const _refreshBar = EventHpBar.prototype.refresh;
    EventHpBar.prototype.refresh = function() {
        if (!this.transform || this._destroyed) return;
        _refreshBar.call(this);
        if (!this._event || this._event._hideHpBar) return;
        if (this._mathLv && !this._mathLv.transform) {
            this._mathLv = null;
            this._mathNum = null;
        }
        if (!this._mathLv) {
            this._mathLv = new Sprite(new Bitmap(96, 18));
            this._mathLv.anchor.set(0.5, 1);
            this.addChild(this._mathLv);
            this._mathNum = new Sprite(new Bitmap(120, 18));
            this._mathNum.anchor.set(0.5, 0);
            this.addChild(this._mathNum);
            this.scale.x = 1.45;
        }
        const level = this._event._mathLevel || 1;
        const maxHp = Math.max(1, Math.round(this._maxHp || 1));
        const now = Math.max(0, Math.round(this.currentHp));
        this._mathLv.y = -(this._bitmapHeight || 8) / 2 - 2;
        this._mathNum.y = (this._bitmapHeight || 8) / 2 + 1;
        drawLabel(this._mathLv, "Lv " + level, 96, 18);
        drawLabel(this._mathNum, now + "/" + maxHp, 120, 18);
    };

    let _bossReadout = null;
    function bossReadoutAlive() {
        return !!(_bossReadout && _bossReadout.transform && !_bossReadout._destroyed);
    }

    function detachBossReadout() {
        if (!bossReadoutAlive()) {
            _bossReadout = null;
            return;
        }
        if (_bossReadout.parent) _bossReadout.parent.removeChild(_bossReadout);
    }

    const _terminateMap = Scene_Map.prototype.terminate;
    Scene_Map.prototype.terminate = function() {
        detachBossReadout();
        detachDoorProgress();
        _terminateMap.call(this);
    };

    function updateBossReadout() {
        const scene = SceneManager._scene;
        if (!(scene instanceof Scene_Map) || !scene._spriteset) return;
        if (!bossReadoutAlive()) {
            _bossReadout = new Sprite(new Bitmap(360, 28));
            _bossReadout.z = 20;
        }
        if (_bossReadout.parent !== scene) {
            if (_bossReadout.parent) _bossReadout.parent.removeChild(_bossReadout);
            scene.addChild(_bossReadout);
        }
        const boss = $gameMap.events().filter(function(ev) {
            return ev && !ev._erased && ev.event() && /<boss>/i.test(ev.event().note || "");
        })[0];
        const bitmap = _bossReadout.bitmap;
        bitmap.clear();
        if (!boss || !$gameSwitches.value(17)) {
            _bossReadout.visible = false;
            return;
        }
        const bar = scene._spriteset._eventHpBars && scene._spriteset._eventHpBars.filter(function(hp) {
            return hp._event === boss;
        })[0];
        const now = bar ? Math.max(0, Math.round(bar.currentHp)) : 0;
        const maxHp = bar ? Math.max(1, Math.round(bar._maxHp || 1)) : 1;
        const level = boss._mathLevel || 8;
        bitmap.fontSize = 20;
        bitmap.outlineWidth = 4;
        bitmap.outlineColor = "#000000";
        bitmap.textColor = "#ffe28a";
        bitmap.drawText("Lv " + level + "  " + now + "/" + maxHp, 0, 0, 360, 28, "center");
        _bossReadout.x = (Graphics.boxWidth - 360) / 2;
        _bossReadout.y = 8;
        _bossReadout.visible = true;
    }

    let _doorProgress = null;
    function doorProgressAlive() {
        return !!(_doorProgress && _doorProgress.transform && !_doorProgress._destroyed);
    }

    function detachDoorProgress() {
        if (!doorProgressAlive()) {
            _doorProgress = null;
            return;
        }
        if (_doorProgress.parent) _doorProgress.parent.removeChild(_doorProgress);
    }

    function updateDoorProgress() {
        const scene = SceneManager._scene;
        if (!(scene instanceof Scene_Map) || !scene._spriteset) return;
        const countVar = mainCountVar($gameMap.mapId());
        const show = !!countVar && $gameMap.mapId() !== 7;
        if (!show) {
            if (doorProgressAlive()) _doorProgress.visible = false;
            return;
        }
        if (!doorProgressAlive()) {
            _doorProgress = new Sprite(new Bitmap(520, 28));
            _doorProgress.z = 20;
        }
        if (_doorProgress.parent !== scene) {
            if (_doorProgress.parent) _doorProgress.parent.removeChild(_doorProgress);
            scene.addChild(_doorProgress);
        }
        const answered = Math.min(3, Number($gameVariables.value(countVar)) || 0);
        const left = MATH_requiredEnemiesLeft();
        const bitmap = _doorProgress.bitmap;
        bitmap.clear();
        bitmap.fontSize = 20;
        bitmap.outlineWidth = 4;
        bitmap.outlineColor = "#000000";
        bitmap.textColor = answered >= 3 && left === 0 ? "#b6f2b0" : "#ffffff";
        const text = answered >= 3 && left === 0
            ? "答對 3/3　北門已開"
            : "答對 " + answered + "/3　還剩 " + left + " 隻";
        bitmap.drawText(text, 0, 0, 520, 28, "center");
        _doorProgress.x = (Graphics.boxWidth - 520) / 2;
        _doorProgress.y = 8;
        _doorProgress.visible = true;
    }

    window.MATH_openShop = function() {
        const goods = [[0, PACK_ITEM, 1, 20]];
        if ($gameSwitches.value(47)) goods.push([1, LONG_SWORD, 1, 100]);
        SceneManager.push(Scene_Shop);
        SceneManager.prepareNextScene(goods, false);
    };

    lockSkillSlots();
})();
