#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");

function readJson(rel) {
    return JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
}

function writeJson(rel, data) {
    const file = path.join(root, rel);
    const pretty = fs.readFileSync(file, "utf8").startsWith("{\n");
    const text = pretty ? JSON.stringify(data, null, 2) + "\n" : JSON.stringify(data);
    fs.writeFileSync(file, text);
}

const tilesets = readJson("data/Tilesets.json");
const infos = readJson("data/MapInfos.json");
const system = readJson("data/System.json");

const GRASS = 2816;
const PATH = 7644;
const TREE = [178, 179, 184, 185];
const BUSH = 156;
const STONE = 208;
const WATER = 2048;
const CANOPY = 176;
const FLOWER = 157;
const ROCK = 192;
const PILLAR = 160;
const DSTAR = 64;

function loadMap(id) {
    return readJson("data/Map" + String(id).padStart(3, "0") + ".json");
}

function saveMap(id, map) {
    writeJson("data/Map" + String(id).padStart(3, "0") + ".json", map);
}

function blankConditions() {
    return {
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
    };
}

function endCmd(indent) {
    return { code: 0, indent: indent || 0, parameters: [] };
}

function showText(lines, indent) {
    const list = [{ code: 101, indent: indent || 0, parameters: ["", 0, 0, 2, ""] }];
    lines.forEach(function (line) {
        list.push({ code: 401, indent: indent || 0, parameters: [line] });
    });
    return list;
}

function setVar(id, value, indent) {
    return { code: 122, indent: indent || 0, parameters: [id, id, 0, 0, value] };
}

function scriptCmd(text, indent) {
    return { code: 355, indent: indent || 0, parameters: [text] };
}

function pageBase(trigger) {
    return {
        conditions: blankConditions(),
        directionFix: true,
        image: { tileId: 0, characterName: "", characterIndex: 0, direction: 2, pattern: 1 },
        moveFrequency: 3,
        moveRoute: { list: [{ code: 0, parameters: [] }], repeat: true, skippable: false, wait: false },
        moveSpeed: 3,
        moveType: 0,
        priorityType: 0,
        stepAnime: false,
        through: true,
        trigger: trigger,
        walkAnime: false,
        list: [endCmd(0)]
    };
}

function eventByName(map, name) {
    return map.events.find(function (ev) { return ev && ev.name === name; });
}

function moveEvent(map, name, x, y) {
    const ev = eventByName(map, name);
    if (!ev) throw new Error("missing " + name);
    ev.x = x;
    ev.y = y;
}

function setFirstMessage(ev, lines) {
    const list = ev.pages[0].list;
    const start = list.findIndex(function (c) { return c.code === 101; });
    if (start < 0) return;
    let end = start + 1;
    while (end < list.length && list[end].code === 401) end += 1;
    const indent = list[start].indent || 0;
    const body = lines.map(function (line) {
        return { code: 401, indent: indent, parameters: [line] };
    });
    list.splice(start + 1, end - (start + 1), ...body);
}

function stripTopicLines(ev) {
    if (!ev.pages) return;
    ev.pages.forEach(function (page) {
        page.list = page.list.filter(function (c) {
            return !(c.code === 401 && String(c.parameters[0]).indexOf("AIQ") >= 0);
        });
        page.list.forEach(function (c) {
            if (c.code !== 401) return;
            const text = String(c.parameters[0]);
            if (text.indexOf("中一") >= 0) c.parameters[0] = "這是證題石。";
            if (text.indexOf("答題石還差") >= 0) c.parameters[0] = text.replace("答題石", "證題石");
            if (text.indexOf("這道門還沒開") >= 0) c.parameters[0] = "這道石門還沒開。";
        });
    });
}

function prependQuizPause(map) {
    map.events.forEach(function (ev) {
        if (!ev || ev.name !== "答題石") return;
        ev.pages.forEach(function (page) {
            if (page.list.some(function (c) { return c.code === 355 && String(c.parameters[0]).indexOf("MATH_beginQuizPause") >= 0; })) return;
            page.list.unshift(scriptCmd("MATH_beginQuizPause();", 0));
        });
    });
}

function setHp(ev, hp) {
    let note = ev.note || "";
    if (note.indexOf("<hp:") >= 0) {
        note = note.replace(/<hp:\s*\d+>/, "<hp: " + hp + ">");
    } else {
        note = (note.trim() + " <hp: " + hp + ">").trim();
    }
    ev.note = note;
}

function paint(map, tilesetId, floorKind, walls, decor) {
    const w = map.width;
    const h = map.height;
    const size = w * h;
    const data = new Array(size * 6).fill(0);
    const kind = Math.floor((floorKind - 2048) / 48);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const i = y * w + x;
            const key = x + "," + y;
            data[i] = walls[key] ? floorKind : floorKind;
            if (walls[key]) data[size + i] = walls[key];
            if (decor[key]) data[size * 2 + i] = decor[key];
        }
    }
    map.tilesetId = tilesetId;
    map.data = data;
    map._floorKind = kind;
}

function blockedByTile(map, x, y) {
    const flags = tilesets[map.tilesetId].flags;
    if (x < 0 || y < 0 || x >= map.width || y >= map.height) return true;
    for (let z = 0; z < 6; z++) {
        const tile = map.data[z * map.width * map.height + y * map.width + x];
        const flag = flags[tile] || 0;
        if ((flag & 0x10) !== 0) continue;
        if ((flag & 0x0f) !== 0) return true;
    }
    return false;
}

function flood(map, sx, sy) {
    const w = map.width;
    const h = map.height;
    const seen = new Uint8Array(w * h);
    const q = [[sx, sy]];
    if (blockedByTile(map, sx, sy)) return seen;
    seen[sy * w + sx] = 1;
    while (q.length) {
        const cur = q.pop();
        const x = cur[0];
        const y = cur[1];
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
            const nx = x + d[0];
            const ny = y + d[1];
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) return;
            const i = ny * w + nx;
            if (seen[i] || blockedByTile(map, nx, ny)) return;
            seen[i] = 1;
            q.push([nx, ny]);
        });
    }
    return seen;
}

function assertReach(map, label, seen, points) {
    const w = map.width;
    points.forEach(function (p) {
        const i = p.y * w + p.x;
        if (!seen[i]) throw new Error(label + " cannot reach " + p.name + " " + p.x + "," + p.y);
    });
}

function occupied(map) {
    const set = new Set();
    map.events.forEach(function (ev) {
        if (ev) set.add(ev.x + "," + ev.y);
    });
    return set;
}

function put(walls, x, y, tile, busy) {
    const key = x + "," + y;
    if (busy.has(key)) return;
    walls[key] = tile;
}

function buildOutdoor(map, opts) {
    const w = map.width;
    const h = map.height;
    const busy = occupied(map);
    const walls = {};
    const decor = {};
    const floorPath = {};
    function treeAt(x, y, n) {
        put(walls, x, y, TREE[(x + y + n) % TREE.length], busy);
        const key = x + "," + y;
        if (walls[key]) decor[key] = CANOPY;
    }
    for (let x = 0; x < w; x++) {
        treeAt(x, 0, 0);
        treeAt(x, h - 1, 1);
    }
    for (let y = 0; y < h; y++) {
        treeAt(0, y, 2);
        treeAt(w - 1, y, 3);
    }
    opts.stone.forEach(function (p) { put(walls, p[0], p[1], STONE, busy); });
    opts.water.forEach(function (p) { put(walls, p[0], p[1], WATER, busy); });
    opts.bush.forEach(function (p) { put(walls, p[0], p[1], BUSH, busy); });
    opts.extraTrees.forEach(function (p) { treeAt(p[0], p[1], 1); });
    opts.path.forEach(function (p) {
        const key = p[0] + "," + p[1];
        if (walls[key] || busy.has(key) && false) return;
        if (!walls[key]) floorPath[key] = true;
    });
    // Gate mouth stays open even if a border tree was placed.
    opts.clear.forEach(function (p) {
        delete walls[p[0] + "," + p[1]];
        delete decor[p[0] + "," + p[1]];
    });
    paint(map, 2, GRASS, walls, decor);
    const size = w * h;
    Object.keys(floorPath).forEach(function (key) {
        const parts = key.split(",");
        const x = Number(parts[0]);
        const y = Number(parts[1]);
        if (walls[key]) return;
        map.data[y * w + x] = PATH;
    });
    opts.flowers.forEach(function (p) {
        const key = p[0] + "," + p[1];
        if (walls[key] || busy.has(key)) return;
        map.data[size * 2 + yIndex(w, p[0], p[1])] = FLOWER;
    });
}

function yIndex(w, x, y) {
    return y * w + x;
}

function cellsRect(x1, y1, x2, y2) {
    const out = [];
    for (let y = y1; y <= y2; y++) {
        for (let x = x1; x <= x2; x++) out.push([x, y]);
    }
    return out;
}

function lineX(x1, x2, y) {
    const out = [];
    for (let x = x1; x <= x2; x++) out.push([x, y]);
    return out;
}

function lineY(x, y1, y2) {
    const out = [];
    for (let y = y1; y <= y2; y++) out.push([x, y]);
    return out;
}

function buildDungeon(map, floor, rocks) {
    const w = map.width;
    const h = map.height;
    const busy = occupied(map);
    const walls = {};
    const decor = {};
    for (let x = 0; x < w; x++) {
        put(walls, x, 0, ROCK, busy);
        put(walls, x, h - 1, ROCK, busy);
    }
    for (let y = 0; y < h; y++) {
        put(walls, 0, y, ROCK, busy);
        put(walls, w - 1, y, ROCK, busy);
    }
    Object.keys(rocks).forEach(function (key) {
        const parts = key.split(",");
        put(walls, Number(parts[0]), Number(parts[1]), rocks[key], busy);
    });
    paint(map, 4, floor, walls, decor);
    const size = w * h;
    Object.keys(walls).forEach(function (key) {
        const parts = key.split(",");
        const x = Number(parts[0]);
        const y = Number(parts[1]);
        if ((x + y) % 5 === 0) map.data[size * 2 + y * w + x] = DSTAR;
    });
}

function fillRock(w, h) {
    const rocks = {};
    for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) rocks[x + "," + y] = ROCK;
    }
    return rocks;
}

function carve(rocks, cells) {
    cells.forEach(function (p) { delete rocks[p[0] + "," + p[1]]; });
}

function pillar(rocks, x, y) {
    rocks[x + "," + y] = PILLAR;
}

function addOnceTalk(map, name, x, y, lines) {
    const id = map.events.reduce(function (max, ev) { return Math.max(max, ev ? ev.id : 0); }, 0) + 1;
    const first = pageBase(3);
    first.list = showText(lines, 0).concat([
        { code: 123, indent: 0, parameters: ["A", 0] },
        endCmd(0)
    ]);
    const second = pageBase(0);
    second.conditions.selfSwitchValid = true;
    second.conditions.selfSwitchCh = "A";
    second.list = [endCmd(0)];
    const ev = { id: id, name: name, note: "", x: x, y: y, pages: [first, second] };
    map.events.push(ev);
}

function tutorialList() {
    const steps = [];
    function branch(value, body) {
        steps.push({ value: value, body: body });
    }
    branch(0, showText([
        "試煉塔立在北邊。你要沿著塔往上走。",
        "塔裡的證題石會出題。答對，門才會開。"
    ], 1).concat([setVar(78, 1, 1)]));
    branch(1, showText([
        "用 W A S D 走動，空白鍵衝刺。手掣用左搖桿，LT 衝刺。",
        "先走出幾步。"
    ], 1).concat([setVar(78, 2, 1)]));
    branch(2, [scriptCmd("if (Math.abs($gamePlayer.x - 16) + Math.abs($gamePlayer.y - 22) >= 3) { $gameVariables.setValue(78, 3); }", 1)]);
    branch(3, showText([
        "看到史萊姆就走近，按 U 或滑鼠左鍵打它。手掣按 X。",
        "先打倒一隻。"
    ], 1).concat([setVar(78, 4, 1)]));
    branch(4, [scriptCmd("var left = 0; $gameMap.events().forEach(function(e){ if (e.event().name === \"Slime\" && !e._erased) left++; }); if (left < 8) { $gameVariables.setValue(78, 5); }", 1)]);
    branch(5, showText([
        "西南邊有回復之泉。走過去按 E。手掣按 A。",
        "泉水會補血，45 秒後才能再用。"
    ], 1).concat([setVar(78, 6, 1)]));
    branch(6, [scriptCmd("if ($gameSystem._mathSpringAt && $gameSystem._mathSpringAt[1]) { $gameVariables.setValue(78, 7); }", 1)]);
    branch(7, showText([
        "發光的箱子是血包。打開後按 G 使用。手掣按 Y。"
    ], 1).concat([setVar(78, 8, 1)]));
    branch(8, [scriptCmd("var opened = false; $gameMap.events().forEach(function(e){ if ((e.event().note || \"\").indexOf(\"<hpPack>\") >= 0 && $gameSelfSwitches.value([$gameMap.mapId(), e.eventId(), \"A\"])) opened = true; }); if (opened) { $gameVariables.setValue(78, 9); }", 1)]);
    branch(9, showText([
        "發光的水晶是證題石。走過去按 E 答題。手掣按 A。"
    ], 1).concat([setVar(78, 10, 1)]));
    branch(10, [scriptCmd("if ($gameSystem._mathQuizOpened && !$gameMap.isEventRunning() && !$gameMessage.isBusy() && !($gameTemp && $gameTemp._mzqCombatPause)) { $gameVariables.setValue(78, 11); }", 1)]);
    branch(11, showText([
        "清光這張圖的史萊姆，並答對 3 題，北邊的石門就會開。",
        "往北走就是上塔。"
    ], 1).concat([
        setVar(78, 12, 1),
        { code: 121, indent: 1, parameters: [46, 46, 0] }
    ]));
    function nest(rest, indent) {
        if (!rest.length) return [];
        const step = rest[0];
        const list = [{ code: 111, indent: indent, parameters: [1, 78, 0, step.value, 0] }];
        step.body.forEach(function (cmd) {
            list.push({ code: cmd.code, indent: indent + 1, parameters: cmd.parameters });
        });
        const more = nest(rest.slice(1), indent + 1);
        if (more.length) {
            list.push({ code: 411, indent: indent, parameters: [] });
            more.forEach(function (cmd) { list.push(cmd); });
        }
        list.push({ code: 412, indent: indent, parameters: [] });
        return list;
    }
    return nest(steps, 0).concat([endCmd(0)]);
}

function installTutorial(map) {
    const ev = map.events.find(function (e) { return e && e.id === 1; });
    const run = pageBase(4);
    run.list = tutorialList();
    const done = pageBase(0);
    done.conditions.switch1Id = 46;
    done.conditions.switch1Valid = true;
    done.list = [endCmd(0)];
    ev.name = "試煉引導";
    ev.note = "";
    ev.x = 1;
    ev.y = 1;
    ev.pages = [run, done];
}

function addTrap(map) {
    const id = map.events.reduce(function (max, ev) { return Math.max(max, ev ? ev.id : 0); }, 0) + 1;
    const first = pageBase(1);
    first.list = showText(["這是陷阱的樣子。這一次只是示範，不會扣血。"], 0).concat([
        { code: 123, indent: 0, parameters: ["A", 0] },
        endCmd(0)
    ]);
    const second = pageBase(0);
    second.conditions.selfSwitchValid = true;
    second.list = [endCmd(0)];
    map.events.push({ id: id, name: "陷阱示範", note: "", x: 27, y: 11, pages: [first, second] });
}

function springsToWaterfall(map) {
    map.events.forEach(function (ev) {
        if (!ev || (ev.note || "").indexOf("<spring>") < 0 && ev.name !== "回復之泉") return;
        ev.pages.forEach(function (page) {
            if (!page.image) return;
            if (page.image.characterName === "!Other2") page.image.characterIndex = 2;
        });
    });
}

function enemiesRespectWalls(map) {
    map.events.forEach(function (ev) {
        if (!ev || (ev.note || "").indexOf("<enemy>") < 0) return;
        if ((ev.note || "").indexOf("<boss>") >= 0) return;
        ev.pages.forEach(function (page) { page.through = false; });
    });
}

function keyPoints(map) {
    const points = [];
    map.events.forEach(function (ev) {
        if (!ev) return;
        if (ev.name.indexOf("門") >= 0 || ev.name.indexOf("回") >= 0 || ev.name.indexOf("入口") >= 0) {
            points.push({ name: ev.name, x: ev.x, y: ev.y });
        }
    });
    return points;
}

function neighborReachable(map, seen, ev) {
    const w = map.width;
    const spots = [[ev.x, ev.y], [ev.x + 1, ev.y], [ev.x - 1, ev.y], [ev.x, ev.y + 1], [ev.x, ev.y - 1]];
    return spots.some(function (p) {
        if (p[0] < 0 || p[1] < 0 || p[0] >= map.width || p[1] >= map.height) return false;
        if (blockedByTile(map, p[0], p[1])) return false;
        return seen[p[1] * w + p[0]] === 1;
    });
}

if (process.argv[2] === "--retutorial") {
    const shaped = loadMap(1);
    const guide = shaped.events.find(function (ev) { return ev && ev.name === "試煉引導"; });
    guide.pages[0].list = tutorialList();
    saveMap(1, shaped);
    console.log("tutorial list refreshed");
    process.exit(0);
}

if (loadMap(1).displayName === "試煉坡") {
    console.error("maps already shaped; use --retutorial to refresh the tutorial only");
    process.exit(1);
}

// ----- map 1 試煉坡 -----
const map1 = loadMap(1);
map1.displayName = "試煉坡";
map1.note = "主線第 1 圖。塔腳草原，試煉坡。";
installTutorial(map1);
addTrap(map1);
setFirstMessage(eventByName(map1, "嚮導"), [
    "短劍用 U 攻擊。證題石按 E。空白鍵衝刺。",
    "史萊姆清光，證題石答對 3 題，北邊石門才開。"
]);
map1.events.forEach(function (ev) {
    if (ev && ev.name === "Slime") setHp(ev, 30);
});

const path1 = [];
for (let y = 2; y <= 22; y++) path1.push([15, y], [16, y], [17, y]);
for (let x = 6; x <= 24; x++) path1.push([x, 20], [x, 21]);
for (let y = 10; y <= 20; y++) path1.push([8, y], [9, y]);
for (let y = 8; y <= 20; y++) path1.push([24, y], [25, y]);
const bush1 = [];
for (let y = 7; y <= 16; y++) if (y !== 11 && y !== 14) bush1.push([11, y]);
for (let y = 5; y <= 14; y++) if (y !== 9) bush1.push([22, y]);
const water1 = [];
for (let y = 4; y <= 7; y++) for (let x = 1; x <= 3; x++) water1.push([x, y]);
for (let y = 10; y <= 11; y++) for (let x = 28; x <= 29; x++) water1.push([x, y]);
const stone1 = [];
for (let x = 4; x <= 30; x++) {
    if (x >= 15 && x <= 17) continue;
    stone1.push([x, 1]);
}
stone1.push([14, 2], [18, 2], [14, 3], [18, 3]);
const clear1 = [];
for (let x = 15; x <= 17; x++) clear1.push([x, 0], [x, 1], [x, 2]);
const flowers1 = [];
for (let y = 4; y <= 20; y += 4) flowers1.push([19, y]);
buildOutdoor(map1, {
    stone: stone1,
    water: water1,
    bush: bush1,
    extraTrees: [[4, 8], [5, 12], [29, 6], [30, 16], [6, 16]],
    path: path1,
    clear: clear1,
    flowers: flowers1
});

// ----- map 4 環塔林徑 -----
const map2 = loadMap(4);
map2.displayName = "環塔林徑";
map2.note = "主線第 2 圖。環塔林徑，和試煉坡同一片室外。";
setFirstMessage(eventByName(map2, "告示"), [
    "環塔林徑。樹比坡上密一點。",
    "清光怪物並答對 3 題，才能往北。南邊可以回試煉坡。"
]);
map2.events.forEach(function (ev) {
    if (!ev) return;
    if (ev.name === "Fire Bat") setHp(ev, 48);
    if (ev.name === "Scorpion") setHp(ev, 18);
});
const path2 = [];
for (let y = 2; y <= 22; y++) {
    if (y === 11 || y === 12) continue;
    path2.push([15, y], [16, y], [17, y]);
}
for (let y = 8; y <= 15; y++) path2.push([11, y], [12, y], [21, y], [22, y]);
for (let x = 11; x <= 22; x++) path2.push([x, 8], [x, 15]);
const trees2 = [[15, 11], [16, 11], [17, 11], [16, 12], [4, 6], [5, 9], [6, 14], [7, 18], [28, 5], [29, 9], [28, 15], [27, 19], [9, 6], [24, 6], [8, 16], [25, 17]];
const clear2 = [];
for (let x = 15; x <= 17; x++) clear2.push([x, 0], [x, 1], [x, 2]);
const stone2 = [];
for (let x = 8; x <= 26; x++) {
    if (x >= 15 && x <= 17) continue;
    stone2.push([x, 1]);
}
stone2.push([14, 2], [18, 2]);
buildOutdoor(map2, {
    stone: stone2,
    water: [],
    bush: [],
    extraTrees: trees2,
    path: path2,
    clear: clear2,
    flowers: [[19, 6], [13, 16]]
});
addOnceTalk(map2, "進圖一句", 1, 1, [
    "環塔林徑。和坡上同一片日光，只是樹更密。往北繼續上塔。"
]);

// ----- map 5 試煉門廳 -----
const map3 = loadMap(5);
map3.displayName = "試煉門廳";
map3.note = "主線第 3 圖。塔底石廊，試煉門廳。西門通示範村。";
moveEvent(map3, "血包", 6, 14);
moveEvent(map3, "回復之泉", 26, 10);
const ghosts = map3.events.filter(function (ev) { return ev && ev.name === "Ghost"; });
[[15, 6], [17, 8], [15, 12], [17, 16]].forEach(function (p, i) {
    ghosts[i].x = p[0];
    ghosts[i].y = p[1];
    setHp(ghosts[i], 42);
});
const mages = map3.events.filter(function (ev) { return ev && ev.name === "Fire Mage"; });
[[15, 4], [17, 10], [15, 14], [17, 18]].forEach(function (p, i) {
    mages[i].x = p[0];
    mages[i].y = p[1];
    setHp(mages[i], 40);
});
setFirstMessage(eventByName(map3, "告示"), [
    "試煉門廳。從這裡正式進塔。",
    "北門要清怪並答對 3 題。南邊回林徑。"
]);
setFirstMessage(eventByName(map3, "示範村入口說明"), [
    "西門通往村子，可以去休息。主線往北，上塔。"
]);
const rocks3 = fillRock(map3.width, map3.height);
const open3 = [];
for (let y = 20; y <= 28; y++) for (let x = 2; x <= 31; x++) open3.push([x, y]);
for (let y = 2; y <= 19; y++) open3.push([15, y], [16, y], [17, y]);
for (let y = 13; y <= 16; y++) for (let x = 2; x <= 10; x++) open3.push([x, y]);
open3.push([11, 14], [12, 14], [13, 14], [14, 14]);
for (let y = 8; y <= 12; y++) for (let x = 22; x <= 31; x++) open3.push([x, y]);
open3.push([18, 10], [19, 10], [20, 10], [21, 10]);
open3.push([15, 1], [16, 1], [17, 1]);
carve(rocks3, open3);
buildDungeon(map3, 2912, rocks3);
addOnceTalk(map3, "進圖一句", 1, 1, [
    "試煉門廳。從這裡正式進塔。西門出去是村子，可以休息，現在不必去。"
]);

// ----- map 6 塔基岩道 -----
const map4 = loadMap(6);
map4.displayName = "塔基岩道";
map4.note = "主線第 4 圖。塔基岩道，比門廳窄、比門廳暗。";
moveEvent(map4, "告示", 14, 20);
moveEvent(map4, "答題石", 18, 20);
moveEvent(map4, "血包", 10, 21);
const bigPacks = map4.events.filter(function (ev) { return ev && ev.name === "大血包"; });
bigPacks[0].x = 24;
bigPacks[0].y = 20;
bigPacks[1].x = 8;
bigPacks[1].y = 21;
const ices = map4.events.filter(function (ev) { return ev && ev.name === "Ice Queen"; });
[[12, 7], [22, 7], [12, 13], [22, 13]].forEach(function (p, i) {
    ices[i].x = p[0];
    ices[i].y = p[1];
    setHp(ices[i], 36);
});
const bats = map4.events.filter(function (ev) { return ev && ev.name === "Demon Bat"; });
[[11, 8], [21, 8], [11, 14], [21, 14]].forEach(function (p, i) {
    bats[i].x = p[0];
    bats[i].y = p[1];
    setHp(bats[i], 24);
});
setFirstMessage(eventByName(map4, "告示"), [
    "塔基岩道。路比門廳窄。",
    "冰女王會射冰，魔蝠會召喚小蝙蝠，記得把它們也打掉。",
    "北門進去就是塔頂。南邊回門廳。"
]);
const rocks4 = fillRock(map4.width, map4.height);
const open4 = [];
for (let y = 2; y <= 23; y++) open4.push([16, y], [17, y]);
for (let y = 19; y <= 24; y++) for (let x = 5; x <= 28; x++) open4.push([x, y]);
for (let y = 6; y <= 8; y++) for (let x = 10; x <= 15; x++) open4.push([x, y]);
for (let y = 6; y <= 8; y++) for (let x = 18; x <= 24; x++) open4.push([x, y]);
for (let y = 12; y <= 14; y++) for (let x = 10; x <= 15; x++) open4.push([x, y]);
for (let y = 12; y <= 14; y++) for (let x = 18; x <= 24; x++) open4.push([x, y]);
open4.push([15, 1], [16, 1], [17, 1]);
carve(rocks4, open4);
buildDungeon(map4, 2960, rocks4);

// ----- map 7 塔頂平台 -----
const map5 = loadMap(7);
map5.displayName = "塔頂平台";
map5.note = "主線第 5 圖。塔頂平台。首領 Angel Boss，五種招式。";
setFirstMessage(eventByName(map5, "告示"), [
    "塔頂平台。先在證題石答對 3 題，中間的門才會開。",
    "首領有五種招式。不要站著挨打。空白鍵衝刺，U 貼身攻擊。",
    "南邊可以先回去。"
]);
map5.events.forEach(function (ev) {
    if (ev && ev.name === "Demon Bat") setHp(ev, 24);
});
const rocks5 = {};
for (let x = 1; x < 33; x++) if (x !== 16) rocks5[x + ",14"] = PILLAR;
[[10, 7], [22, 7], [11, 10], [21, 10], [8, 11], [24, 11]].forEach(function (p) {
    pillar(rocks5, p[0], p[1]);
});
buildDungeon(map5, 2816, rocks5);

[map1, map2, map3, map4, map5].forEach(function (map) {
    springsToWaterfall(map);
    enemiesRespectWalls(map);
    prependQuizPause(map);
    map.events.forEach(function (ev) {
        if (ev) stripTopicLines(ev);
    });
});

const names = { 1: "試煉坡", 4: "環塔林徑", 5: "試煉門廳", 6: "塔基岩道", 7: "塔頂平台" };
Object.keys(names).forEach(function (id) {
    infos[id].name = names[id];
});
system.switches[46] = "已看試煉引導";
system.variables[78] = "引導步驟";

function checkMap(map, label, start) {
    const seen = flood(map, start[0], start[1]);
    const points = [];
    map.events.forEach(function (ev) {
        if (!ev) return;
        const page = ev.pages[ev.pages.length - 1];
        const first = ev.pages[0];
        const must = first.priorityType === 0 || first.through || ev.name.indexOf("門") >= 0 || ev.name.indexOf("回") >= 0;
        if (ev.name.indexOf("進圖") >= 0 || ev.name === "試煉引導") return;
        if (must || (ev.note || "").indexOf("<spring>") >= 0 || (ev.note || "").indexOf("<hpPack>") >= 0 || ev.name === "答題石") {
            points.push({ name: ev.name, x: ev.x, y: ev.y });
        }
        if (!neighborReachable(map, seen, ev) && ev.name.indexOf("進圖") < 0 && ev.name !== "試煉引導") {
            throw new Error(label + " event boxed in " + ev.name + " " + ev.x + "," + ev.y);
        }
        const seenPos = {};
    });
    const pos = {};
    map.events.forEach(function (ev) {
        if (!ev) return;
        const key = ev.x + "," + ev.y;
        if (pos[key]) throw new Error(label + " overlap " + ev.name + " and " + pos[key] + " at " + key);
        pos[key] = ev.name;
        const page = ev.pages[0];
        const can = !blockedByTile(map, ev.x, ev.y) || page.through || page.priorityType === 0;
        if (!can) throw new Error(label + " event on wall " + ev.name + " " + key);
    });
    assertReach(map, label, seen, points.filter(function (p) {
        return !blockedByTile(map, p.x, p.y);
    }));
}

checkMap(map1, "試煉坡", [16, 22]);
checkMap(map2, "林徑", [16, 20]);
checkMap(map3, "門廳", [16, 25]);
checkMap(map4, "岩道", [16, 20]);
checkMap(map5, "塔頂", [16, 22]);

[[9, 23], [16, 25], [16, 4]].forEach(function (p) {
    if (blockedByTile(map3, p[0], p[1])) throw new Error("門廳落點被牆擋住 " + p);
});
[[16, 20], [16, 4]].forEach(function (p) {
    if (blockedByTile(map2, p[0], p[1])) throw new Error("林徑落點被牆擋住 " + p);
    if (blockedByTile(map4, p[0], p[1])) throw new Error("岩道落點被牆擋住 " + p);
});
if (blockedByTile(map1, 16, 4) || blockedByTile(map1, 16, 22)) throw new Error("試煉坡起點或回程被擋住");
if (blockedByTile(map5, 16, 22) || blockedByTile(map5, 16, 14)) throw new Error("塔頂落點或門被牆擋住");

saveMap(1, map1);
saveMap(4, map2);
saveMap(5, map3);
saveMap(6, map4);
saveMap(7, map5);
writeJson("data/MapInfos.json", infos);
writeJson("data/System.json", system);

const actors = readJson("data/Actors.json");
actors[1].traits = actors[1].traits.filter(function (t) {
    return !(t.code === 43 && t.dataId === 2);
});
actors[1].name = "旅人";
writeJson("data/Actors.json", actors);

const template = loadMap(3);
template.events.forEach(function (ev) {
    if (!ev) return;
    if (ev.name === "Fire Bat" || ev.name === "Ghost") {
        ev.pages.forEach(function (page) { page.through = false; });
    }
});
const raw = JSON.stringify(template);
let next = raw
    .split("<dmg: 20 - 35>").join("<dmg: 19 - 24>")
    .split("<dmg: 15 - 25>").join("<dmg: 14 - 18>")
    .split("<dmg: Ice Comet> <attacker: Ice Queen>").join("<dmg: 19 - 24> <attacker: Ice Queen>")
    .split("<dmg: Snowflake> <attacker: Ice Queen>").join("<dmg: 19 - 24> <attacker: Ice Queen>")
    .split("<dmg: Demon Bat> <enemyHitbox>").join("<dmg: 19 - 24> <enemyHitbox>");
fs.writeFileSync(path.join(root, "data/Map003.json"), next);

const village = loadMap(69);
springsToWaterfall(village);
village.events.forEach(function (ev) {
    if (!ev) return;
    const image = ev.pages[0] && ev.pages[0].image;
    if (!image || image.characterName !== "!Other2" || image.characterIndex !== 7) return;
    const hasText = ev.pages[0].list.some(function (c) { return c.code === 101; });
    if (hasText) return;
    ev.pages[0].trigger = 0;
    ev.pages[0].list = showText(["這是裝飾，打不開。"], 0).concat([endCmd(0)]);
});
saveMap(69, village);

const pluginsPath = path.join(root, "js/plugins.js");
const plugins = fs.readFileSync(pluginsPath, "utf8");
const hits = plugins.match(/"outlineThickness":"1"/g) || [];
if (hits.length !== 1) throw new Error("outlineThickness count " + hits.length);
fs.writeFileSync(pluginsPath, plugins.replace('"outlineThickness":"1"', '"outlineThickness":"4"'));

console.log("trial tower maps written");
