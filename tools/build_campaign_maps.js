#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const dataDir = path.join(root, "data");

function readJson(rel) {
    return JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
}

function writeJson(rel, value) {
    fs.writeFileSync(path.join(root, rel), JSON.stringify(value, null, 2) + "\n");
}

function cmd(code, indent, parameters) {
    return { code: code, indent: indent, parameters: parameters || [] };
}

function textCmds(lines, indent) {
    const out = [cmd(101, indent, ["", 0, 0, 2, ""])];
    for (const line of lines) out.push(cmd(401, indent, [line]));
    return out;
}

function plugin(indent, name, command, desc, args) {
    return cmd(357, indent, [name, command, desc, args || {}]);
}

function blankConditions(extra) {
    return Object.assign({
        actorId: 1,
        actorValid: false,
        itemId: 1,
        itemValid: false,
        selfSwitchCh: "A",
        selfSwitchValid: false,
        switch1Id: 1,
        switch1Valid: false,
        switch2Id: 1,
        switch2Valid: false,
        variableId: 1,
        variableValid: false,
        variableValue: 0
    }, extra || {});
}

function emptyMove() {
    return { list: [{ code: 0, parameters: [] }], repeat: true, skippable: false, wait: false };
}

function character(name, index, direction) {
    return {
        tileId: 0,
        characterName: name || "",
        characterIndex: index || 0,
        direction: direction || 2,
        pattern: name ? 1 : 0
    };
}

function page(options) {
    return {
        conditions: blankConditions(options.conditions),
        directionFix: !!options.directionFix,
        image: options.image || character(""),
        list: options.list,
        moveFrequency: options.moveFrequency || 3,
        moveRoute: emptyMove(),
        moveSpeed: options.moveSpeed || 3,
        moveType: options.moveType || 0,
        priorityType: options.priorityType == null ? 1 : options.priorityType,
        stepAnime: !!options.stepAnime,
        through: !!options.through,
        trigger: options.trigger == null ? 0 : options.trigger,
        walkAnime: options.walkAnime !== false
    };
}

function event(name, x, y, pages, note) {
    return { id: 0, name: name, note: note || "", pages: pages, x: x, y: y };
}

function spawnCmd(indent, eventId, position, startDegree) {
    return plugin(indent, "Hendrix_Action_Engine", "spawnEvent", "Spawn Event", {
        eventId: eventId,
        position: position,
        startDegree: startDegree || "",
        turnToward: "",
        notSpawnOn: "",
        attachTo: "none",
        gridBased: "false",
        permanent: "false"
    });
}

function hitboxCmd(indent, notetag, frames) {
    return plugin(indent, "Hendrix_Action_Engine", "spawnEventHitbox", "Create Dynamic Event", {
        name: "",
        notetag: notetag,
        comment: "",
        position: "this",
        rotationDegree: "",
        turnToward: "",
        attachTo: "",
        wait: String(frames)
    });
}

function se(indent, name) {
    return cmd(250, indent, [{ name: name, volume: 80, pitch: 100, pan: 0 }]);
}

const NEED_Q = 3;

function gateScript(quizVar) {
    return [
        "var alive = $gameMap.events().filter(function(e){",
        " if (!e || e._erased || !e.event) return false;",
        " var note = e.event().note || \"\";",
        " var tags = note.match(/<[^>]+>/g) || [];",
        " return tags.indexOf(\"<enemy>\") >= 0;",
        "}).length;",
        "$gameVariables.setValue(70, alive);",
        "$gameVariables.setValue(71, Math.max(0, " + NEED_Q + " - $gameVariables.value(" + quizVar + ")));",
        "$gameSwitches.setValue(70, alive === 0 && $gameVariables.value(" + quizVar + ") >= " + NEED_Q + ");"
    ].join("");
}

function gateList(destMap, destX, destY, quizVar) {
    return [
        cmd(355, 0, [gateScript(quizVar)]),
        cmd(111, 0, [0, 70, 0]),
        cmd(250, 1, [{ name: "Move1", volume: 90, pitch: 100, pan: 0 }]),
        cmd(201, 1, [0, destMap, destX, destY, 0, 0]),
        cmd(0, 1, []),
        cmd(411, 0, []),
        cmd(101, 1, ["", 0, 0, 2, ""]),
        cmd(401, 1, ["這道門還沒開。"]),
        cmd(401, 1, ["怪物還剩 \\V[70] 隻。走近後按 U 或滑鼠左鍵攻擊。"]),
        cmd(401, 1, ["答題石還差 \\V[71] 題。發光水晶那裡按 E。"]),
        cmd(0, 1, []),
        cmd(412, 0, []),
        cmd(0, 0, [])
    ];
}

function transferList(destMap, destX, destY) {
    return [
        cmd(250, 0, [{ name: "Move1", volume: 90, pitch: 100, pan: 0 }]),
        cmd(201, 0, [0, destMap, destX, destY, 0, 0]),
        cmd(0, 0, [])
    ];
}

function quizList(topicCode, grade, quizVar, topicName, doorSwitch) {
    const correct = [
        cmd(122, 1, [quizVar, quizVar, 1, 0, 1]),
        cmd(101, 1, ["", 0, 0, 2, ""]),
        cmd(401, 1, ["答對了。這張圖答對 \\V[" + quizVar + "] / " + NEED_Q + " 題。"])
    ];
    if (doorSwitch) {
        correct.push(cmd(111, 1, [1, quizVar, 1, NEED_Q]));
        correct.push(cmd(121, 2, [doorSwitch, doorSwitch, 0]));
        correct.push(cmd(101, 2, ["", 0, 0, 2, ""]));
        correct.push(cmd(401, 2, ["門開了。往北走，首領在裡面。"]));
        correct.push(cmd(0, 2, []));
        correct.push(cmd(412, 1, []));
    }
    correct.push(cmd(0, 1, []));
    return [
        cmd(101, 0, ["", 0, 0, 2, ""]),
        cmd(401, 0, ["答題石：" + topicName]),
        cmd(401, 0, ["按確定選一個答案。這張圖要答對 " + NEED_Q + " 題。"]),
        cmd(401, 0, ["圖片題放在本機的 AIQ 資料夾。沒有圖片時，會改出文字題。"]),
        cmd(122, 0, [980, 980, 0, 0, topicCode]),
        cmd(122, 0, [990, 990, 0, 0, grade]),
        cmd(122, 0, [989, 989, 0, 0, 1]),
        plugin(0, "MZQuizzer", "getQuestion", "出題", {}),
        cmd(111, 0, [0, 991, 0])
    ].concat(correct).concat([
        cmd(411, 0, []),
        cmd(101, 1, ["", 0, 0, 2, ""]),
        cmd(401, 1, ["答錯了。再按一次答題石，會換下一題。"]),
        cmd(0, 1, []),
        cmd(412, 0, []),
        cmd(0, 0, [])
    ]);
}

function crystalPages(list) {
    return [page({
        image: character("!Crystal", 3, 2),
        list: list,
        stepAnime: true,
        trigger: 0,
        priorityType: 1,
        directionFix: true
    })];
}

function personPages(list) {
    return [page({
        image: character("People1", 0, 2),
        list: list,
        trigger: 0,
        walkAnime: true
    })];
}

function doorPages(list) {
    return [page({
        image: character("!Door1", 0, 2),
        list: list,
        trigger: 1,
        priorityType: 0,
        walkAnime: false
    })];
}

function buildTiles(w, h, floor, wall, blocked) {
    const data = new Array(w * h * 6).fill(0);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1;
            data[y * w + x] = edge || blocked.has(x + "," + y) ? wall : floor;
        }
    }
    return data;
}

function makeMap(spec) {
    const blocked = new Set(spec.blocked || []);
    return {
        autoplayBgm: true,
        autoplayBgs: false,
        battleback1Name: "",
        battleback2Name: "",
        bgm: { name: spec.bgm, pan: 0, pitch: 100, volume: 70 },
        bgs: { name: "", pan: 0, pitch: 100, volume: 90 },
        disableDashing: false,
        displayName: spec.displayName,
        encounterList: [],
        encounterStep: 30,
        height: spec.height,
        note: spec.note || "",
        parallaxLoopX: false,
        parallaxLoopY: false,
        parallaxName: "",
        parallaxShow: true,
        parallaxSx: 0,
        parallaxSy: 0,
        scrollType: 0,
        specifyBattleback: false,
        tilesetId: spec.tilesetId,
        width: spec.width,
        data: buildTiles(spec.width, spec.height, spec.floor, spec.wall, blocked),
        events: spec.events
    };
}

function assignIds(events) {
    events[0] = null;
    for (let i = 1; i < events.length; i++) {
        if (events[i]) events[i].id = i;
    }
    return events;
}

function cloneEnemy(template, x, y) {
    const copy = JSON.parse(JSON.stringify(template));
    copy.x = x;
    copy.y = y;
    return copy;
}

const template = readJson("data/Map003.json");
const enemyById = {};
for (const ev of template.events) {
    if (ev) enemyById[ev.id] = ev;
}
const SLIME = enemyById[61];
const BAT = enemyById[38];
const SCORPION = enemyById[31];
const GHOST = enemyById[19];
const MAGE = enemyById[18];
const QUEEN = enemyById[26];
const DEMON = enemyById[37];

function foes(list) {
    return list.map(function(item) {
        return cloneEnemy(item.template, item.x, item.y);
    });
}

function bossEvent(x, y) {
    const bossImage = character("$BigMonster1", 0, 2);
    const frozen = JSON.parse(JSON.stringify(SLIME.pages[2]));
    const stun = JSON.parse(JSON.stringify(SLIME.pages[3]));
    const death = JSON.parse(JSON.stringify(SLIME.pages[4]));
    frozen.image = bossImage;
    stun.image = bossImage;
    death.image = bossImage;
    death.list.splice(1, 0,
        cmd(121, 0, [41, 41, 0]),
        cmd(121, 0, [17, 17, 1]),
        cmd(101, 0, ["", 0, 0, 2, ""]),
        cmd(401, 0, ["守護者倒下了。"]),
        cmd(401, 0, ["去碰中間出現的光門。"])
    );

    const patternBody = function(commands) {
        return commands;
    };
    const patterns = [
        patternBody([
            se(1, "Fire2"),
            spawnCmd(1, "Enemy Fire Disc", "this", "detected target"),
            cmd(230, 1, [25]),
            spawnCmd(1, "Enemy Fire Disc", "this + random(-0.4:0.4), this", "detected target")
        ]),
        patternBody([
            se(1, "Ice2"),
            spawnCmd(1, "Enemy Snowflake", "this, this-0.5", "detected target"),
            cmd(230, 1, [30]),
            spawnCmd(1, "Enemy Ice Comet", "detected target", "")
        ]),
        patternBody([
            se(1, "Sword1"),
            spawnCmd(1, "Boss: Sword", "player", ""),
            cmd(230, 1, [20]),
            spawnCmd(1, "Boss: Sword Down", "player + random(-2:2), player + random(-2:2)", "")
        ]),
        patternBody([
            se(1, "Fire2"),
            spawnCmd(1, "Enemy Fire Dagger", "this + random(-0.6:0.6), this", "detected target"),
            spawnCmd(1, "Enemy Fire Dagger", "this + random(-0.6:0.6), this", "detected target"),
            spawnCmd(1, "Enemy Fire Dagger", "this + random(-0.6:0.6), this", "detected target")
        ]),
        patternBody([
            se(1, "Wind1"),
            spawnCmd(1, "Boss: Sword (Chase Hero)", "this", "detected target"),
            hitboxCmd(1, "<dmg: 18 - 28> <enemyHitbox> <hitbox: 2.2, 2.2>", 18)
        ])
    ];

    const attack = [
        cmd(122, 0, [60, 60, 0, 2, 1, 5])
    ];
    patterns.forEach(function(body, index) {
        attack.push(cmd(111, 0, [1, 60, 0, index + 1]));
        body.forEach(function(command) { attack.push(command); });
        attack.push(cmd(0, 1, []));
        attack.push(cmd(412, 0, []));
    });
    attack.push(cmd(230, 0, [90]));
    attack.push(cmd(0, 0, []));

    return event("Angel Boss", x, y, [
        page({
            image: bossImage,
            list: [cmd(230, 0, [60]), cmd(0, 0, [])],
            trigger: 4,
            moveType: 0,
            moveSpeed: 3,
            stepAnime: true
        }),
        page({
            conditions: { switch1Id: 43, switch1Valid: true },
            image: bossImage,
            list: attack,
            trigger: 4,
            moveType: 2,
            moveSpeed: 3,
            moveFrequency: 4,
            stepAnime: true
        }),
        frozen,
        stun,
        death
    ], "<hp: 900> <enemy> <boss>");
}

function hudEvent() {
    const script = [
        "var boss = $gameMap.events().filter(function(e){",
        " if (!e || e._erased) return false;",
        " return ((e.event().note || \"\").indexOf(\"<boss>\") >= 0);",
        "})[0];",
        "$gameSwitches.setValue(17, !!boss);"
    ].join("");
    return event("Boss血條", 1, 1, [page({
        list: [cmd(355, 0, [script]), cmd(230, 0, [45]), cmd(0, 0, [])],
        trigger: 4,
        priorityType: 0,
        through: true,
        walkAnime: false
    })]);
}

function map001() {
    const w = 34;
    const h = 26;
    const events = [null];
    events.push(event("開場說明", 2, 2, [
        page({
            list: textCmds([
                "這裡是草原試煉，主線從這張圖開始。",
                "移動：W A S D。衝刺：空白鍵。對話與答題：E 或 Enter。",
                "打怪：走近怪物，按 U 或滑鼠左鍵。你已經裝備短劍。",
                "答題：找發光水晶，按 E。每張圖要清光怪物，並答對 3 題。",
                "做完之後，往北走進門。"
            ], 0).concat([cmd(123, 0, ["A", 0]), cmd(0, 0, [])]),
            trigger: 3,
            priorityType: 0,
            through: true
        }),
        page({
            conditions: { selfSwitchCh: "A", selfSwitchValid: true },
            list: [cmd(0, 0, [])],
            trigger: 0,
            priorityType: 0,
            through: true,
            walkAnime: false
        })
    ]));
    events.push(event("嚮導", 14, 20, personPages(textCmds([
        "再講一次：U 攻擊，E 跟水晶答題，空白鍵衝刺。",
        "這張圖的課題是中一基礎計算。",
        "怪物清光，水晶答對 3 題，北門才會開。"
    ], 0))));
    events.push(event("答題石", 18, 20, crystalPages(quizList(1001, 1, 41, "中一 基礎計算", 0))));
    events.push(event("北門", 16, 2, doorPages(gateList(4, 16, 20, 41))));
    foes([
        { template: SLIME, x: 8, y: 8 },
        { template: SLIME, x: 12, y: 6 },
        { template: SLIME, x: 20, y: 6 },
        { template: SLIME, x: 24, y: 8 },
        { template: SLIME, x: 7, y: 12 },
        { template: SLIME, x: 22, y: 12 },
        { template: SLIME, x: 11, y: 15 },
        { template: SLIME, x: 23, y: 15 }
    ]).forEach(function(ev) { events.push(ev); });
    return makeMap({
        width: w,
        height: h,
        tilesetId: 2,
        floor: 2816,
        wall: 48,
        bgm: "Field1",
        displayName: "草原試煉",
        note: "主線第 1 圖。中一基礎計算。",
        blocked: ["6,8", "7,8", "27,10", "28,10", "9,14", "10,14"],
        events: assignIds(events)
    });
}

function map004() {
    const events = [null];
    events.push(event("告示", 14, 18, personPages(textCmds([
        "村外樹林。課題是中一有向數，也就是正數和負數。",
        "蝙蝠會跳過來，蠍子會追你。U 攻擊，水晶按 E。",
        "清光怪物並答對 3 題，才能往北。南邊可以回草原。"
    ], 0))));
    events.push(event("答題石", 18, 18, crystalPages(quizList(1002, 1, 42, "中一 有向數", 0))));
    events.push(event("北門", 16, 2, doorPages(gateList(5, 16, 25, 42))));
    events.push(event("回草原", 16, 23, doorPages(transferList(1, 16, 4))));
    foes([
        { template: BAT, x: 6, y: 7 },
        { template: BAT, x: 11, y: 5 },
        { template: BAT, x: 21, y: 5 },
        { template: BAT, x: 27, y: 7 },
        { template: BAT, x: 8, y: 11 },
        { template: BAT, x: 25, y: 11 },
        { template: SCORPION, x: 10, y: 14 },
        { template: SCORPION, x: 16, y: 10 },
        { template: SCORPION, x: 22, y: 14 },
        { template: SCORPION, x: 27, y: 16 }
    ]).forEach(function(ev) { events.push(ev); });
    return makeMap({
        width: 34,
        height: 26,
        tilesetId: 2,
        floor: 2832,
        wall: 48,
        bgm: "Field2",
        displayName: "村外樹林",
        note: "主線第 2 圖。中一有向數。",
        blocked: ["5,6", "6,6", "28,9", "8,13", "9,13", "26,15"],
        events: assignIds(events)
    });
}

function map005() {
    const events = [null];
    events.push(event("告示", 14, 22, personPages(textCmds([
        "代數迴廊。課題是中一基礎代數（一）。",
        "幽靈和火法師會放遠程招式，空白鍵可以衝刺躲開。",
        "北門要清怪並答對 3 題。南邊回樹林。",
        "西邊那道門接回 Hendrix 示範村。"
    ], 0))));
    events.push(event("答題石", 18, 22, crystalPages(quizList(1003, 1, 43, "中一 基礎代數（一）", 0))));
    events.push(event("北門", 16, 2, doorPages(gateList(6, 16, 20, 43))));
    events.push(event("回樹林", 16, 27, doorPages(transferList(4, 16, 4))));
    events.push(event("回示範村", 9, 26, doorPages(transferList(69, 23, 2))));
    events.push(event("示範村入口說明", 11, 23, personPages(textCmds([
        "你如果是從示範村北口進來的，這裡就是代數迴廊。",
        "往北是主線，往南回樹林，往西這道門回示範村。"
    ], 0))));
    foes([
        { template: GHOST, x: 7, y: 8 },
        { template: GHOST, x: 12, y: 6 },
        { template: GHOST, x: 22, y: 6 },
        { template: GHOST, x: 27, y: 9 },
        { template: MAGE, x: 8, y: 14 },
        { template: MAGE, x: 16, y: 11 },
        { template: MAGE, x: 24, y: 14 },
        { template: MAGE, x: 20, y: 18 }
    ]).forEach(function(ev) { events.push(ev); });
    return makeMap({
        width: 34,
        height: 30,
        tilesetId: 3,
        floor: 2816,
        wall: 48,
        bgm: "Town1",
        displayName: "代數迴廊",
        note: "主線第 3 圖。中一基礎代數（一）。示範村北口傳送到 (9, 23)。",
        blocked: ["6,10", "28,12", "7,16", "27,16"],
        events: assignIds(events)
    });
}

function map006() {
    const events = [null];
    events.push(event("告示", 14, 18, personPages(textCmds([
        "百分法石洞。課題是中一百分法。",
        "冰女王會射冰，魔蝠會召喚小蝙蝠，記得把它們也打掉。",
        "北門進去就是塔頂。南邊回迴廊。"
    ], 0))));
    events.push(event("答題石", 18, 18, crystalPages(quizList(1005, 1, 44, "中一 百分法（一）", 0))));
    events.push(event("北門", 16, 2, doorPages(gateList(7, 16, 22, 44))));
    events.push(event("回迴廊", 16, 23, doorPages(transferList(5, 16, 4))));
    foes([
        { template: QUEEN, x: 8, y: 6 },
        { template: QUEEN, x: 24, y: 6 },
        { template: QUEEN, x: 7, y: 12 },
        { template: QUEEN, x: 26, y: 12 },
        { template: DEMON, x: 12, y: 8 },
        { template: DEMON, x: 20, y: 8 },
        { template: DEMON, x: 11, y: 14 },
        { template: DEMON, x: 22, y: 14 }
    ]).forEach(function(ev) { events.push(ev); });
    return makeMap({
        width: 34,
        height: 26,
        tilesetId: 4,
        floor: 2816,
        wall: 1,
        bgm: "Dungeon1",
        displayName: "百分法石洞",
        note: "主線第 4 圖。中一百分法。",
        blocked: ["5,7", "6,7", "28,9", "29,9", "9,15", "25,15"],
        events: assignIds(events)
    });
}

function map007() {
    const blocked = [];
    for (let x = 1; x <= 32; x++) {
        if (x !== 16) blocked.push(x + ",14");
    }
    const events = [null];
    events.push(event("告示", 13, 18, personPages(textCmds([
        "塔頂。課題是中一基礎代數（二），解方程式。",
        "先在水晶答對 3 題，中間的門才會開。",
        "首領有五種招式：火盤、冰花加冰彗星、落劍、火匕首、追擊劍加近身。",
        "不要站樁。空白鍵衝刺，U 貼身攻擊。南邊可以先回去。"
    ], 0))));
    events.push(event("答題石", 19, 18, crystalPages(quizList(1004, 1, 45, "中一 基礎代數（二）", 43))));
    events.push(event("首領之門", 16, 14, [
        page({
            image: character("!Door1", 0, 2),
            list: textCmds([
                "這道門還關著。",
                "先到南邊的水晶答對 3 題。"
            ], 0).concat([cmd(0, 0, [])]),
            trigger: 0,
            priorityType: 1,
            walkAnime: false
        }),
        page({
            conditions: { switch1Id: 43, switch1Valid: true },
            list: [cmd(0, 0, [])],
            trigger: 0,
            priorityType: 0,
            through: true,
            walkAnime: false
        })
    ]));
    events.push(event("回石洞", 16, 24, doorPages(transferList(6, 16, 4))));
    events.push(bossEvent(16, 6));
    events.push(hudEvent());
    foes([
        { template: DEMON, x: 8, y: 4 },
        { template: DEMON, x: 24, y: 4 },
        { template: DEMON, x: 8, y: 9 },
        { template: DEMON, x: 24, y: 9 }
    ]).forEach(function(ev) { events.push(ev); });
    events.push(event("光門", 16, 8, [
        page({
            list: [cmd(0, 0, [])],
            trigger: 0,
            priorityType: 0,
            through: true,
            walkAnime: false
        }),
        page({
            conditions: { switch1Id: 41, switch1Valid: true },
            image: character("!Crystal", 2, 2),
            list: textCmds([
                "你打倒塔頂的守護者了。",
                "這一輪主線到這裡。光門會送你回草原，怪物如果重生，再清一次就能過門。"
            ], 0).concat(transferList(1, 16, 4)),
            trigger: 1,
            priorityType: 0,
            stepAnime: true,
            directionFix: true
        })
    ]));
    return makeMap({
        width: 34,
        height: 26,
        tilesetId: 6,
        floor: 2816,
        wall: 48,
        bgm: "Castle1",
        displayName: "塔頂決戰",
        note: "主線第 5 圖。中一基礎代數（二）。首領 Angel Boss，五種招式。",
        blocked: blocked,
        events: assignIds(events)
    });
}

function patchVillage(map) {
    for (let i = 0; i < map.events.length; i++) {
        const ev = map.events[i];
        if (ev && (ev.note || "").indexOf("<campaign>") >= 0) map.events[i] = null;
    }
    const tilesets = readJson("data/Tilesets.json");
    const flags = tilesets[map.tilesetId].flags;
    const used = new Set();
    map.events.forEach(function(ev) {
        if (ev) used.add(ev.x + "," + ev.y);
    });
    function walkable(x, y) {
        if (x < 1 || y < 1 || x >= map.width - 1 || y >= map.height - 1) return false;
        for (let z = 0; z < 6; z++) {
            const id = map.data[z * map.width * map.height + y * map.width + x];
            const flag = flags[id] || 0;
            if ((flag & 0x10) !== 0) continue;
            if ((flag & 0x0f) !== 0) return false;
        }
        return true;
    }
    function occupy(x, y) {
        const key = x + "," + y;
        if (used.has(key) || !walkable(x, y)) {
            throw new Error("village tile blocked " + key);
        }
        used.add(key);
    }
    const extra = [];
    function pushAt(ev, x, y) {
        occupy(x, y);
        ev.x = x;
        ev.y = y;
        ev.note = ((ev.note || "") + " <campaign>").trim();
        extra.push(ev);
    }
    const spots = [
        [SLIME, 6, 23],
        [SLIME, 14, 23],
        [SLIME, 21, 23],
        [SLIME, 10, 16],
        [SCORPION, 18, 17],
        [SCORPION, 9, 9],
        [BAT, 19, 9],
        [BAT, 13, 12]
    ];
    spots.forEach(function(spot) {
        pushAt(cloneEnemy(spot[0], spot[1], spot[2]), spot[1], spot[2]);
    });
    pushAt(event("答題石", 17, 14, crystalPages(
        textCmds([
            "練習答題石。課題是中一基礎計算。",
            "這裡答對不算進主線的 3 題。主線從草原試煉的水晶算起。"
        ], 0).concat([
            cmd(122, 0, [980, 980, 0, 0, 1001]),
            cmd(122, 0, [990, 990, 0, 0, 1]),
            cmd(122, 0, [989, 989, 0, 0, 1]),
            plugin(0, "MZQuizzer", "getQuestion", "出題", {}),
            cmd(111, 0, [0, 991, 0]),
            cmd(101, 1, ["", 0, 0, 2, ""]),
            cmd(401, 1, ["答對了。"]),
            cmd(0, 1, []),
            cmd(411, 0, []),
            cmd(101, 1, ["", 0, 0, 2, ""]),
            cmd(401, 1, ["答錯了。再按一次。"]),
            cmd(0, 1, []),
            cmd(412, 0, []),
            cmd(0, 0, [])
        ])
    )), 17, 14);
    pushAt(event("北口說明", 23, 3, personPages(textCmds([
        "往北走出缺口，會進代數迴廊。",
        "打怪按 U 或滑鼠左鍵。答題按 E，找發光水晶。",
        "主線如果要從頭玩，請用開始地圖草原試煉。"
    ], 0))), 23, 3);
    let maxId = 0;
    map.events.forEach(function(ev) { if (ev && ev.id > maxId) maxId = ev.id; });
    extra.forEach(function(ev) {
        maxId += 1;
        ev.id = maxId;
        map.events[maxId] = ev;
    });
    return map;
}

function patchPlugins() {
    const rel = "js/plugins.js";
    const file = path.join(root, rel);
    let src = fs.readFileSync(file, "utf8");
    const entry = '{"name":"mathTextQuiz","status":true,"description":"沒有 AIQ 題圖時改出中一文字題","parameters":{}},';
    if (!src.includes('"name":"mathTextQuiz"')) {
        const needle = '{"name":"MZQuizzer"';
        if (!src.includes(needle)) throw new Error("找不到 MZQuizzer 外掛登記");
        src = src.replace(needle, entry + needle);
        fs.writeFileSync(file, src);
    }
}

function patchWeaponChecks() {
    const file = path.join(dataDir, "CommonEvents.json");
    let src = fs.readFileSync(file, "utf8");
    const swordFrom = 'equippedWpn(\\"type\\") == \\"Sword\\"';
    const swordTo = '[\\"劍\\",\\"Sword\\"].includes(equippedWpn(\\"type\\"))';
    const gunFrom = 'equippedWpn(\\"type\\") == \\"Gun\\"';
    const gunTo = '(equippedWpn(\\"name\\") == \\"Gun\\" || equippedWpn(\\"type\\") == \\"Gun\\")';
    if (src.includes(swordFrom)) {
        if (src.split(swordFrom).length - 1 !== 1) throw new Error("劍的攻擊條件不只一處");
        src = src.replace(swordFrom, swordTo);
    } else if (!src.includes(swordTo)) {
        throw new Error("找不到劍的攻擊條件");
    }
    if (src.includes(gunFrom)) {
        const gunCount = src.split(gunFrom).length - 1;
        if (gunCount < 1 || gunCount > 2) throw new Error("槍的攻擊條件出現 " + gunCount + " 次");
        src = src.split(gunFrom).join(gunTo);
    } else if (!src.includes(gunTo)) {
        throw new Error("找不到槍的攻擊條件");
    }
    fs.writeFileSync(file, src);
}

function patchActor() {
    const actors = readJson("data/Actors.json");
    actors[1].equips[0] = 1;
    writeJson("data/Actors.json", actors);
}

function patchSystem(startX, startY) {
    const system = readJson("data/System.json");
    system.startMapId = 1;
    system.startX = startX;
    system.startY = startY;
    function nameAt(list, index, text) {
        while (list.length <= index) list.push("");
        if (!list[index]) list[index] = text;
    }
    nameAt(system.switches, 17, "Boss血條");
    nameAt(system.switches, 41, "塔頂Boss已打倒");
    nameAt(system.switches, 43, "塔頂門已開");
    nameAt(system.switches, 70, "過圖檢查");
    nameAt(system.variables, 41, "草原答對題數");
    nameAt(system.variables, 42, "樹林答對題數");
    nameAt(system.variables, 43, "迴廊答對題數");
    nameAt(system.variables, 44, "石洞答對題數");
    nameAt(system.variables, 45, "塔頂答對題數");
    nameAt(system.variables, 60, "Boss招式");
    nameAt(system.variables, 70, "剩餘怪物");
    nameAt(system.variables, 71, "剩餘題數");
    writeJson("data/System.json", system);
}

function patchMapInfos() {
    const infos = readJson("data/MapInfos.json");
    function ensure(id, name, order) {
        infos[id] = {
            id: id,
            expanded: false,
            name: name,
            order: order,
            parentId: 0,
            scrollX: 480,
            scrollY: 360
        };
    }
    infos[1].name = "草原試煉";
    ensure(4, "村外樹林", 4);
    ensure(5, "代數迴廊", 5);
    ensure(6, "百分法石洞", 6);
    ensure(7, "塔頂決戰", 7);
    writeJson("data/MapInfos.json", infos);
}

function main() {
    const maps = {
        "data/Map001.json": map001(),
        "data/Map004.json": map004(),
        "data/Map005.json": map005(),
        "data/Map006.json": map006(),
        "data/Map007.json": map007()
    };
    Object.keys(maps).forEach(function(rel) { writeJson(rel, maps[rel]); });
    const village = patchVillage(readJson("data/Map069.json"));
    writeJson("data/Map069.json", village);
    patchPlugins();
    patchWeaponChecks();
    patchActor();
    patchSystem(16, 22);
    patchMapInfos();
    console.log("campaign maps written");
}

main();
