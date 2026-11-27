#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");

function readJson(rel) {
    return JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
}

function writeJson(rel, value) {
    fs.writeFileSync(path.join(root, rel), JSON.stringify(value));
}

function cmd(code, indent, parameters) {
    return { code: code, indent: indent, parameters: parameters || [] };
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

function character(name, index, pattern) {
    return {
        tileId: 0,
        characterName: name,
        characterIndex: index || 0,
        direction: 2,
        pattern: pattern == null ? 1 : pattern
    };
}

function pickupEvent(itemId, amount, label, x, y) {
    const lines = amount > 1
        ? ["得到" + label + " ×" + amount + "。", "按 G 使用。血包回復 50 HP，大血包回復 100 HP。"]
        : ["得到" + label + "。", "按 G 使用。血包回復 50 HP，大血包回復 100 HP。"];
    const list = [
        cmd(250, 0, [{ name: "Item3", volume: 90, pitch: 100, pan: 0 }]),
        cmd(126, 0, [itemId, 0, 0, amount]),
        cmd(101, 0, ["", 0, 0, 2, ""]),
        cmd(401, 0, [lines[0]]),
        cmd(401, 0, [lines[1]]),
        cmd(123, 0, ["A", 0]),
        cmd(0, 0, [])
    ];
    return {
        id: 0,
        name: label,
        note: "<hpPack>",
        x: x,
        y: y,
        pages: [
            {
                conditions: blankConditions(),
                directionFix: true,
                image: character("!Chest", 0, 1),
                list: list,
                moveFrequency: 3,
                moveRoute: { list: [{ code: 0, parameters: [] }], repeat: true, skippable: false, wait: false },
                moveSpeed: 3,
                moveType: 0,
                priorityType: 1,
                stepAnime: false,
                through: false,
                trigger: 1,
                walkAnime: false
            },
            {
                conditions: blankConditions({ selfSwitchCh: "A", selfSwitchValid: true }),
                directionFix: true,
                image: Object.assign(character("!Chest", 0, 1), { direction: 8 }),
                list: [cmd(0, 0, [])],
                moveFrequency: 3,
                moveRoute: { list: [{ code: 0, parameters: [] }], repeat: true, skippable: false, wait: false },
                moveSpeed: 3,
                moveType: 0,
                priorityType: 0,
                stepAnime: false,
                through: true,
                trigger: 0,
                walkAnime: false
            }
        ]
    };
}

function walkable(map, flags, x, y) {
    if (x < 1 || y < 1 || x >= map.width - 1 || y >= map.height - 1) return false;
    for (let z = 0; z < 6; z++) {
        const tile = map.data[z * map.width * map.height + y * map.width + x];
        const flag = flags[tile] || 0;
        if ((flag & 0x10) !== 0) continue;
        if ((flag & 0x0f) !== 0) return false;
    }
    return true;
}

function addPacks(map, flags, packs) {
    map.events = map.events.map(function(ev) {
        if (ev && (ev.note || "").indexOf("<hpPack>") >= 0) return null;
        return ev;
    });
    const used = new Set();
    map.events.forEach(function(ev) {
        if (ev) used.add(ev.x + "," + ev.y);
    });
    let maxId = 0;
    map.events.forEach(function(ev) {
        if (ev && ev.id > maxId) maxId = ev.id;
    });
    packs.forEach(function(pack) {
        const key = pack.x + "," + pack.y;
        if (used.has(key) || !walkable(map, flags, pack.x, pack.y)) {
            throw new Error(map.displayName + " 血包位置不能放 " + key);
        }
        used.add(key);
        maxId += 1;
        const ev = pickupEvent(pack.itemId, pack.amount || 1, pack.label, pack.x, pack.y);
        ev.id = maxId;
        map.events[maxId] = ev;
    });
}

function patchItems() {
    const items = readJson("data/Items.json");
    const small = items[7];
    const large = items[8];
    small.name = "血包";
    small.description = "回復 50 點 HP。戰鬥中按 G 使用。";
    small.iconIndex = 337;
    small.consumable = true;
    small.occasion = 0;
    small.scope = 11;
    small.effects = [{ code: 11, dataId: 0, value1: 0, value2: 50 }];
    large.name = "大血包";
    large.description = "回復 100 點 HP。戰鬥中按 G 使用。";
    large.iconIndex = 353;
    large.consumable = true;
    large.occasion = 0;
    large.scope = 11;
    large.effects = [{ code: 11, dataId: 0, value1: 0, value2: 100 }];
    writeJson("data/Items.json", items);
}

function patchHotbarKey() {
    const file = path.join(root, "js/Hendrix_HUD_Designer_Data.json");
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    let found = 0;
    const list = Array.isArray(data) ? data : (data.elements || data);
    const visit = function(node) {
        if (!node || typeof node !== "object") return;
        if (node.hotbarSlotName === "Item" && node.hotbarBehavior === "item_only") {
            node.hotbarKeyboard = "G";
            found += 1;
        }
        if (Array.isArray(node)) node.forEach(visit);
        else Object.keys(node).forEach(function(key) { visit(node[key]); });
    };
    visit(list);
    if (found !== 1) throw new Error("Item 快捷欄找到 " + found + " 個");
    fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
}

function patchIntro(map) {
    const intro = map.events.find(function(ev) { return ev && ev.name === "開場說明"; });
    if (!intro) return;
    const list = intro.pages[0].list;
    const already = list.some(function(c) {
        return c.code === 401 && String(c.parameters[0]).indexOf("按 G") >= 0;
    });
    if (already) return;
    const insertAt = list.findIndex(function(c) {
        return c.code === 401 && String(c.parameters[0]).indexOf("打怪") >= 0;
    });
    const line = cmd(401, 0, ["血包按 G。泉水按 E，45 秒才能再用。沒被打到時，HP 每秒回復 1 點。"]);
    if (insertAt >= 0) list.splice(insertAt + 1, 0, line);
    else list.splice(Math.max(0, list.length - 2), 0, line);
}

function patchPlugins() {
    const file = path.join(root, "js/plugins.js");
    let src = fs.readFileSync(file, "utf8");
    if (src.indexOf('"name":"hpSupport"') >= 0) return;
    const needle = '{"name":"mathTextQuiz"';
    const entry = '{"name":"hpSupport","status":true,"description":"血包與慢速回血","parameters":{}},';
    if (src.indexOf(needle) < 0) throw new Error("找不到 mathTextQuiz");
    src = src.replace(needle, entry + needle);
    fs.writeFileSync(file, src);
}

function main() {
    const tilesets = readJson("data/Tilesets.json");
    const plans = {
        1: [
            { itemId: 7, label: "血包", x: 10, y: 18 },
            { itemId: 7, label: "血包", x: 22, y: 20 }
        ],
        4: [
            { itemId: 7, label: "血包", x: 12, y: 20 },
            { itemId: 7, label: "血包", x: 24, y: 18 }
        ],
        5: [
            { itemId: 7, label: "血包", x: 8, y: 20 },
            { itemId: 8, label: "大血包", x: 24, y: 22 }
        ],
        6: [
            { itemId: 7, label: "血包", x: 10, y: 16 },
            { itemId: 8, label: "大血包", x: 24, y: 18 },
            { itemId: 8, label: "大血包", x: 6, y: 16 }
        ],
        7: [
            { itemId: 8, label: "大血包", x: 10, y: 20 },
            { itemId: 8, label: "大血包", x: 22, y: 20 }
        ]
    };
    Object.keys(plans).forEach(function(id) {
        const file = "data/Map" + String(id).padStart(3, "0") + ".json";
        const map = readJson(file);
        addPacks(map, tilesets[map.tilesetId].flags, plans[id]);
        if (Number(id) === 1) patchIntro(map);
        fs.writeFileSync(path.join(root, file), JSON.stringify(map));
    });
    patchItems();
    patchHotbarKey();
    patchPlugins();
    console.log("health packs added");
}

main();
