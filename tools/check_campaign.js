#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
let failed = 0;

function check(name, ok, detail) {
    if (!ok) {
        failed += 1;
        console.error("FAIL", name, detail || "");
    } else {
        console.log("ok", name);
    }
}

function readJson(rel) {
    return JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
}

const tilesets = readJson("data/Tilesets.json");
const infos = readJson("data/MapInfos.json");
const system = readJson("data/System.json");
const actors = readJson("data/Actors.json");
const maps = {};
for (const id of [1, 3, 4, 5, 6, 7, 69]) {
    maps[id] = readJson("data/Map" + String(id).padStart(3, "0") + ".json");
}

function walkable(map, x, y) {
    const flags = tilesets[map.tilesetId].flags;
    if (x < 0 || y < 0 || x >= map.width || y >= map.height) return false;
    for (let z = 0; z < 6; z++) {
        const tile = map.data[z * map.width * map.height + y * map.width + x];
        const flag = flags[tile] || 0;
        if ((flag & 0x10) !== 0) continue;
        if ((flag & 0x0f) !== 0) return false;
    }
    return true;
}

function commands(map) {
    const list = [];
    for (const ev of map.events) {
        if (!ev) continue;
        for (const pg of ev.pages) {
            for (const c of pg.list) list.push({ ev: ev, c: c });
        }
    }
    return list;
}

function exactEnemy(note) {
    return ((note || "").match(/<[^>]+>/g) || []).indexOf("<enemy>") >= 0;
}

check("開始地圖是草原試煉", system.startMapId === 1 && system.startX === 16 && system.startY === 22);
check("開始座標可走", walkable(maps[1], system.startX, system.startY));
check("主角裝備短劍", actors[1].equips[0] === 1);

const ce = fs.readFileSync(path.join(root, "data/CommonEvents.json"), "utf8");
check("攻擊認中文劍", ce.includes('[\\"劍\\",\\"Sword\\"].includes(equippedWpn(\\"type\\"))'));
check("攻擊不再只認英文 Sword", !ce.includes('equippedWpn(\\"type\\") == \\"Sword\\"'));
check("槍用武器名稱", ce.includes('equippedWpn(\\"name\\") == \\"Gun\\"'));
check("外掛有文字題", fs.readFileSync(path.join(root, "js/plugins.js"), "utf8").includes('"name":"mathTextQuiz"'));

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, "js/plugins/mathTextQuiz.js"), "utf8"), ctx);
const bank = ctx.window.MZQ_TEXT_BANK;
const chapters = ["1A01", "1A02", "1A03", "1A05", "1A04"];
chapters.forEach(function(ch) {
    const rows = bank[ch] || [];
    check(ch + " 有 8 題", rows.length === 8, String(rows.length));
    rows.forEach(function(item) {
        const norm = function(s) { return String(s).replace(/\u2212/g, "-"); };
        const shown = item.choices[item.answer];
        check(ch + " " + item.q, norm(shown) === norm(item.expect), shown + " vs " + item.expect);
        if (item.solve != null) {
            const value = eval(item.solve);
            const numeric = Number(norm(item.expect).replace(/元/g, "").replace(/%/g, ""));
            check(ch + " 算式 " + item.q, numeric === value, numeric + " vs " + value);
        }
    });
});

const playable = [1, 4, 5, 6, 7];
check("地圖清單有五張主線", playable.every(function(id) { return infos[id] && infos[id].name; }));

let enemyTotal = 0;
playable.forEach(function(id) {
    const map = maps[id];
    const foes = map.events.filter(function(ev) { return ev && exactEnemy(ev.note); });
    enemyTotal += foes.length;
    check("地圖 " + id + " " + map.displayName + " 有怪物", foes.length >= 4, String(foes.length));
    const seen = new Set();
    map.events.forEach(function(ev) {
        if (!ev) return;
        const key = ev.x + "," + ev.y;
        check("地圖 " + id + " 事件不重疊 " + ev.name, !seen.has(key), key);
        seen.add(key);
        const page = ev.pages[0];
        const canStand = walkable(map, ev.x, ev.y) || page.through || page.priorityType === 0;
        check("地圖 " + id + " 事件在可走格 " + ev.name + " @" + key, canStand);
    });
});
check("主線怪物至少 30 隻", enemyTotal >= 30, String(enemyTotal));

const bossMap = maps[7];
const boss = bossMap.events.find(function(ev) { return ev && (ev.note || "").indexOf("<boss>") >= 0; });
check("首領存在", !!boss && exactEnemy(boss.note) && boss.note.indexOf("<hp: 900>") >= 0);
const spawns = [];
boss.pages.forEach(function(pg) {
    pg.list.forEach(function(c) {
        if (c.code === 357 && c.parameters[1] === "spawnEvent") spawns.push(c.parameters[3].eventId);
        if (c.code === 357 && c.parameters[1] === "spawnEventHitbox") spawns.push("hitbox");
    });
});
const uniqueMoves = new Set(spawns);
check("首領招式至少 5 種", uniqueMoves.size >= 5, [...uniqueMoves].join(", "));

function transfers(map) {
    const out = [];
    commands(map).forEach(function(row) {
        if (row.c.code === 201) out.push({ ev: row.ev, params: row.c.parameters });
    });
    return out;
}

[1, 4, 5, 6, 7, 69].forEach(function(id) {
    transfers(maps[id]).forEach(function(tr) {
        const mapId = tr.params[1];
        const x = tr.params[2];
        const y = tr.params[3];
        const dest = maps[mapId];
        check("過圖 " + id + " " + tr.ev.name + " -> " + mapId, !!dest && !!infos[mapId], JSON.stringify(tr.params));
        if (dest) check("落點可走 " + mapId + " " + x + "," + y, walkable(dest, x, y));
    });
});

const villageExit = maps[69].events.find(function(ev) { return ev && ev.name === "Transfer (Mountain Village)"; });
check("示範村北口仍前往地圖 5", villageExit && villageExit.pages[0].list.some(function(c) {
    return c.code === 201 && c.parameters[1] === 5 && c.parameters[2] === 9 && c.parameters[3] === 23;
}));
check("地圖 5 的 (9,23) 可走", walkable(maps[5], 9, 23));

[1, 4, 5, 6, 7, 69].forEach(function(id) {
    const quiz = commands(maps[id]).some(function(row) {
        return row.c.code === 357 && row.c.parameters[0] === "MZQuizzer" && row.c.parameters[1] === "getQuestion";
    });
    check("地圖 " + id + " 有答題指令", quiz);
});

check("沒有把 AIQ 圖放進專案", !fs.existsSync(path.join(root, "img/pictures/AIQ")));

const quizzer = fs.readFileSync(path.join(root, "js/plugins/MZQuizzer.js"), "utf8");
check("答題會在沒有圖片時改用文字題", quizzer.includes("mzqUseTextQuestion") && quizzer.includes("mzqAskTextQuestion"));
check("略過缺答案的題不會撞未定義變數", quizzer.includes("var diff = Number($gameVariables.value(990)) || 0;"));

if (failed) {
    console.error("failed", failed);
    process.exit(1);
}
console.log("all checks passed, enemies", enemyTotal);
