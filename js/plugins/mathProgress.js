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
        { id: 2, name: "火匕首", mp: 15, slot: "Skill 1", slotIndex: 0, key: "q", pad: "R1", cast: "Fire Dagger",
            what: "火匕首會朝前方射出火匕首。想拉開距離時用。消耗 15 MP。",
            story: "這一課在練單位和次序。先看清前方那一格，再把火送出去。像算式要先處理最前面的一步，不能一開始就跳去後面。" },
        { id: 11, name: "傳送", mp: 15, slot: "Skill 2", slotIndex: 1, key: "c", pad: "R2", cast: "Teleportation",
            what: "傳送會朝你正在走的方向瞬移。被圍住時用。消耗 15 MP。",
            story: "傳送是位移。被圍住時換一個位置，像把一項從等號左邊移到右邊，式子還是同一題，只是你站的地方換了。" },
        { id: 5, name: "冰霜", mp: 20, slot: "Skill 3", slotIndex: 2, key: "f", pad: "L1", cast: "Snowflake",
            what: "冰霜會射出一顆慢速冰花，碰到就炸開。消耗 20 MP。",
            story: "冰霜是條件。冰花要碰到才炸開。條件還沒成立，先不要把後面的計算做完。" },
        { id: 3, name: "火盤", mp: 20, slot: "Skill 1", slotIndex: 0, key: "q", pad: "R1", cast: "Fire Disc",
            what: "火盤會向前飛再飛回來。它會換進第 1 個技能鍵。消耗 20 MP。",
            story: "火盤會飛出去再飛回來。像一個數代進式子之後，還要代回原式檢查。第 1 鍵會改成火盤，火匕首仍然學會了，之後可以再調。" }
    ];

    const CAST_NAMES = {
        2: "Fire Dagger",
        3: "Fire Disc",
        5: "Snowflake",
        11: "Teleportation"
    };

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
        for (let i = 0; i < LESSONS.length; i++) {
            if (!state.lessons[LESSONS[i].id]) return LESSONS[i];
        }
        return null;
    }

    function lessonById(id) {
        for (let i = 0; i < LESSONS.length; i++) {
            if (LESSONS[i].id === id) return LESSONS[i];
        }
        return null;
    }

    window.MATH_schoolInteract = function(interpreter) {
        const state = sys();
        if (!Number($gameVariables.value(GRADE_VAR))) {
            $gameMessage.add("學堂要先選年級。中一到中六都可以，選了之後五張主線會換成那個年級的題。");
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
            $gameMessage.add("四課都上完了。三個技能鍵會留著，離開學堂、換樓層也不會掉。");
            $gameMessage.add("想把火匕首和火盤對調，現在就可以調。");
            $gameMessage.setChoices(["調整技能", "先這樣"], 0, 1);
            $gameMessage.setChoiceCallback(function(n) {
                if (n === 0) openHotbarChooser();
            });
            if (interpreter) interpreter.setWaitMode("message");
            return;
        }
        state.step = { lesson: lesson.id, phase: "explain" };
        $gameMessage.add(lesson.story);
        $gameMessage.add(lesson.what);
        $gameMessage.add("看完這段，我就教你學會，並裝上右邊的技能鍵。");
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
            pushHotbar(lesson.slot, lesson.id);
            if (actor) actor.setMp(actor.mmp);
            step.phase = "cast";
            step.ignoreUntil = 0;
            $gameMessage.add("你學會了" + lesson.name + "，已經裝上第 " + (lesson.slotIndex + 1) + " 個技能鍵。");
            $gameMessage.add("走到練習假人旁邊，按畫面上的「" + lesson.name + "」。不用按 Tab，也不用按鍵盤。");
            return true;
        }
        return false;
    }

    const HOTBAR_SLOTS = [
        { id: 1791359613814, name: "Skill 1", label: "第1鍵", key: "q" },
        { id: 1791359681931, name: "Skill 2", label: "第2鍵", key: "c" },
        { id: 1791359696384, name: "Skill 3", label: "第3鍵", key: "f" }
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
            return lesson.name + "已放進第 " + (HOTBAR_SLOTS.indexOf(slot) + 1) + " 鍵。";
        }
        if (step && step.phase === "equip" && lesson) {
            return "已放進第 " + (HOTBAR_SLOTS.indexOf(slot) + 1) + " 鍵，會留著。";
        }
        return ($dataSkills[skillId] ? $dataSkills[skillId].name : "技能") + "已放進第 " + (HOTBAR_SLOTS.indexOf(slot) + 1) + " 鍵。這一格會留著。";
    }

    function openHotbarChooser() {
        const skills = learnedCombatSkills();
        if (!skills.length) {
            $gameMessage.add("還沒學會可以放的技能。先去學堂。");
            return;
        }
        $gameTemp._mathHotbarSkills = skills.map(function(skill) { return skill.id; });
        $gameMessage.add("放進哪一個技能鍵？放好會留著。");
        $gameMessage.setChoices(["第1鍵", "第2鍵", "第3鍵", "取消"], 0, 3);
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
        const name = $gameTemp && $gameTemp._mathCastName;
        if (!name) return;
        const state = sys();
        const step = state.step;
        if (!step || step.phase !== "cast") {
            $gameTemp._mathCastName = "";
            return;
        }
        if (Graphics.frameCount <= (step.ignoreUntil || 0)) return;
        const lesson = lessonById(step.lesson);
        if (!lesson || name !== lesson.cast) {
            $gameTemp._mathCastName = "";
            return;
        }
        $gameTemp._mathCastName = "";
        if (!nearDummy()) {
            if (!$gameTemp._mathCastFar) {
                $gameTemp._mathCastFar = true;
                $gameMessage.add("技能已經放出去了。走到練習假人旁邊，再按一次「" + lesson.name + "」。");
            }
            return;
        }
        if (state.lessons[lesson.id]) return;
        state.lessons[lesson.id] = true;
        state.step = null;
        $gameTemp._mathCastFar = false;
        $gameParty.gainGold(20);
        $gameMessage.add(lesson.name + "施放成功。這一課完成，得到 20 金。");
        if (lesson.id === 2) {
            $gameSwitches.setValue(47, true);
            $gameSwitches.setValue(48, true);
            $gameMessage.add("第 1 課完成。村子北邊可以走向下一層。另外三課現在也能上。");
        } else if (lessonAvailable()) {
            $gameMessage.add("回數學導師那裡，上下一課。四課都可以這一次上完。");
        } else {
            $gameMessage.add("四課都在技能鍵上了。離開學堂之後，換樓層也不會掉。");
        }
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
            if (ev.isSpawnEvent) return false;
            const data = ev.event();
            if (!data) return false;
            const note = data.note || "";
            if (note.indexOf("<enemy>") < 0) return false;
            if (note.indexOf("<boss>") >= 0 || note.indexOf("<optional>") >= 0) return false;
            const page = ev.page && ev.page();
            if (!page) return false;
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
        if (mapId === 5 && $gameSwitches) $gameSwitches.setValue(50, true);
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
        noteCastSuccess();
        advanceSchoolTalk();
        updateBossReadout();
        updateDoorProgress();
        nudgeBossDoor();
    };

    const _doBuy = Scene_Shop.prototype.doBuy;
    Scene_Shop.prototype.doBuy = function(number) {
        const item = this._item;
        _doBuy.call(this, number);
        if (item && DataManager.isWeapon(item)) {
            const actor = $gameParty.leader();
            const current = actor && actor.equips()[0];
            const now = current && current.params ? current.params[2] : 0;
            if (actor && item.params && item.params[2] >= now && actor.canEquip(item)) {
                actor.changeEquip(0, item);
                $gameMessage.add(item.name + "已裝備。攻擊比原來高。");
            }
        }
        if (item && item.id === PACK_ITEM && !$gameSystem._mathToldPack) {
            $gameSystem._mathToldPack = true;
            $gameMessage.add("帶在身上。畫面上的血包鍵會顯示還剩幾個，按一下就用。");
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
        const show = !!countVar;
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
        let text = answered >= 3 && left === 0
            ? "答對 3/3　北門已開"
            : "答對 " + answered + "/3　還剩 " + left + " 隻";
        if ($gameMap.mapId() === 7) {
            text = answered >= 3 ? "答對 3/3　往北走進首領之門" : "答對 " + answered + "/3　首領之門還關著";
        }
        bitmap.drawText(text, 0, 0, 520, 28, "center");
        _doorProgress.x = (Graphics.boxWidth - 520) / 2;
        _doorProgress.y = 8;
        _doorProgress.visible = true;
    }

    window.MATH_shopGoods = function() {
        return [
            [0, PACK_ITEM, 1, 20],
            [0, 8, 1, 40],
            [0, 11, 1, 25],
            [1, LONG_SWORD, 1, 100]
        ];
    };

    window.MATH_openShop = function() {
        SceneManager.push(Scene_Shop);
        SceneManager.prepareNextScene(window.MATH_shopGoods(), false);
    };

    window.MATH_shopTalk = function(interpreter) {
        const gold = $gameParty.gold();
        if (!$gameSystem._mathShopStory) {
            $gameSystem._mathShopStory = true;
            $gameMessage.add("商店是取捨。血包 20 金回 50。大血包 40 金回 100，一次回得多，可是每一點血比較貴。");
            $gameMessage.add("魔力藥 25 金回 40，技能才用得到。長劍 100 金，攻擊更高，就要少買幾次藥。");
            $gameMessage.add("你現在有 " + gold + " 金。泉水已經封了，回血要自己決定買不買。");
        } else {
            $gameMessage.add("你現在有 " + gold + " 金。血包 20、大血包 40、魔力藥 25、長劍 100。");
        }
        if (interpreter) {
            interpreter._mathShopAfter = true;
            interpreter.setWaitMode("message");
        }
    };

    window.MATH_leaveVillage = function(interpreter) {
        const learned = !!sys().lessons[2];
        if (!learned) {
            const now = Graphics.frameCount || 0;
            if ($gameTemp._mathLeaveHint && now - $gameTemp._mathLeaveHint < 90) return;
            $gameTemp._mathLeaveHint = now;
            $gameMessage.add("先去學堂。數學導師會把技能裝上右邊的大鍵。");
            $gameMessage.add("四課可以這一次上完。上完第一課，這裡才通往下一層。");
            if (interpreter) interpreter.setWaitMode("message");
            return;
        }
        if ($gameSwitches.value(50)) {
            $gamePlayer.reserveTransfer(5, 9, 23, 2, 0);
            return;
        }
        $gameMessage.add("學堂這一步過了。下一層是環塔林徑。先處理地面的蠍子，牠們是負方向。");
        if (interpreter) {
            interpreter._mathLeaveAfter = "map4";
            interpreter.setWaitMode("message");
            return;
        }
        $gamePlayer.reserveTransfer(4, 16, 20, 8, 0);
    };

    const _mathWaitMode = Game_Interpreter.prototype.updateWaitMode;
    Game_Interpreter.prototype.updateWaitMode = function() {
        const waiting = _mathWaitMode.call(this);
        if (waiting) return true;
        if (this._mathShopAfter && $gameMessage && !$gameMessage.isBusy()) {
            this._mathShopAfter = false;
            window.MATH_openShop();
        }
        if (this._mathLeaveAfter === "map4" && $gameMessage && !$gameMessage.isBusy()) {
            this._mathLeaveAfter = "";
            $gamePlayer.reserveTransfer(4, 16, 20, 8, 0);
        }
        return false;
    };

    window.MATH_enterBossArena = function() {
        const count = Number($gameVariables.value(45)) || 0;
        if (count < 3 && !$gameSwitches.value(43)) {
            $gameMessage.add("這道門還關著。塔頂要同時滿足條件：南邊水晶答對 3 題，門才開。");
            return;
        }
        $gameSwitches.setValue(43, true);
        if (!$gameTemp._mathBossEntered) {
            $gameTemp._mathBossEntered = true;
            $gameMessage.add("條件齊了。往北就是天使首領。牠會連放八招，用衝刺躲開。");
        }
        $gamePlayer.reserveTransfer(7, 16, 12, 8, 2);
    };

    function nudgeBossDoor() {
        if (!$gameMap || $gameMap.mapId() !== 7 || !$gamePlayer || !$gameVariables) return;
        const count = Number($gameVariables.value(45)) || 0;
        if (count >= 3) $gameSwitches.setValue(43, true);
        if (count < 3 && !$gameSwitches.value(43)) return;
        if ($gamePlayer.isTransferring()) return;
        if ($gameMap.isEventRunning && $gameMap.isEventRunning()) return;
        if ($gameMessage && $gameMessage.isBusy()) return;
        if (Math.abs($gamePlayer.x - 16) > 0.55) return;
        if ($gamePlayer.y < 13.55 || $gamePlayer.y > 15.15) return;
        if ($gamePlayer.direction() !== 8) return;
        $gamePlayer.reserveTransfer(7, 16, 12, 8, 2);
    }

    window.MATH_slotSkill = function(index) {
        const slot = HOTBAR_SLOTS[index];
        if (!slot || !$gameSystem || !$gameSystem._mathSkillSlots) return null;
        const id = Number($gameSystem._mathSkillSlots[slot.id]) || 0;
        return id && $dataSkills[id] ? $dataSkills[id] : null;
    };

    window.MATH_castHotbar = function(index) {
        if ($gameMessage && $gameMessage.isBusy()) return false;
        if ($gameMap && $gameMap.isEventRunning && $gameMap.isEventRunning()) return false;
        if ($gameSwitches && $gameSwitches.value(3)) return false;
        const slot = HOTBAR_SLOTS[index];
        const skill = window.MATH_slotSkill(index);
        const actor = $gameParty.leader();
        if (!slot || !skill || !actor) {
            if (!$gameTemp._mathEmptySkillHint) {
                $gameTemp._mathEmptySkillHint = true;
                $gameMessage.add("這個技能鍵是空的。去村子的學堂，跟數學導師學。");
            }
            return false;
        }
        if (!actor.isLearnedSkill(skill.id)) return false;
        if (actor.mp < skill.mpCost) {
            const now = Graphics.frameCount;
            if (!$gameTemp._mathMpHint || now - $gameTemp._mathMpHint > 120) {
                $gameTemp._mathMpHint = now;
                $gameMessage.add("魔力不夠，放不出" + skill.name + "。商店有魔力藥。");
            }
            return false;
        }
        const castName = CAST_NAMES[skill.id] || skill.name;
        actor.gainMp(-skill.mpCost);
        $gameVariables.setValue(10, castName);
        $gameVariables.setValue(15, skill.id === 5 ? "Ice Spell" : "Fire Spell");
        $gameSwitches.setValue(3, true);
        return true;
    };

    window.MATH_packStatus = function() {
        const large = $dataItems[8];
        const small = $dataItems[PACK_ITEM];
        const largeCount = large ? $gameParty.numItems(large) : 0;
        const smallCount = small ? $gameParty.numItems(small) : 0;
        if (largeCount > 0) return { name: "大血包", count: largeCount };
        return { name: "血包", count: smallCount };
    };

    window.MATH_useHealthPack = function() {
        if (window.MATH_equipBestHealthPack) window.MATH_equipBestHealthPack();
        const status = window.MATH_packStatus();
        const actor = $gameParty.leader();
        if (!actor || !actor.isAlive()) return false;
        if (!status.count) {
            const now = Graphics.frameCount;
            if (!$gameTemp._mathPackEmpty || now - $gameTemp._mathPackEmpty > 120) {
                $gameTemp._mathPackEmpty = now;
                $gameMessage.add("沒有血包了。回村子的商店買。泉水不會再免費補血。");
            }
            return false;
        }
        if (actor.hp >= actor.mhp) return false;
        const item = status.name === "大血包" ? $dataItems[8] : $dataItems[PACK_ITEM];
        if (!item || !actor.canUse(item)) return false;
        const action = new Game_Action(actor);
        action.setItem(item.id);
        action.apply(actor);
        if (window.MATH_equipBestHealthPack) window.MATH_equipBestHealthPack();
        return true;
    };

    lockSkillSlots();
})();
