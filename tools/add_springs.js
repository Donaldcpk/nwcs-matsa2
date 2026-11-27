#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");

function readJson(rel) {
    return JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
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

function text(indent, lines) {
    const out = [cmd(101, indent, ["", 0, 0, 2, ""])];
    lines.forEach(function(line) { out.push(cmd(401, indent, [line])); });
    return out;
}

function springEvent(x, y) {
    const list = [cmd(355, 0, ["MATH_useSpring();"])];
    list.push(cmd(111, 0, [1, 75, 0, 1]));
    list.push(cmd(250, 1, [{ name: "Recovery", volume: 90, pitch: 100, pan: 0 }]));
    text(1, ["你在泉邊休息，HP 回復了 \\V[76] 點。", "這口泉要 45 秒才會再滿。"]).forEach(function(c) { list.push(c); });
    list.push(cmd(0, 1, []));
    list.push(cmd(412, 0, []));
    list.push(cmd(111, 0, [1, 75, 0, 0]));
    text(1, ["泉水還在積蓄，還要 \\V[77] 秒。"]).forEach(function(c) { list.push(c); });
    list.push(cmd(0, 1, []));
    list.push(cmd(412, 0, []));
    list.push(cmd(111, 0, [1, 75, 0, 2]));
    text(1, ["你的 HP 已經滿了。"]).forEach(function(c) { list.push(c); });
    list.push(cmd(0, 1, []));
    list.push(cmd(412, 0, []));
    list.push(cmd(0, 0, []));
    return {
        id: 0,
        name: "回復之泉",
        note: "<spring>",
        x: x,
        y: y,
        pages: [{
            conditions: blankConditions(),
            directionFix: true,
            image: {
                tileId: 0,
                characterName: "!Other2",
                characterIndex: 1,
                direction: 2,
                pattern: 1
            },
            list: list,
            moveFrequency: 3,
            moveRoute: { list: [{ code: 0, parameters: [] }], repeat: true, skippable: false, wait: false },
            moveSpeed: 3,
            moveType: 0,
            priorityType: 1,
            stepAnime: true,
            through: false,
            trigger: 0,
            walkAnime: false
        }]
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

function addSpring(map, flags, x, y) {
    map.events = map.events.map(function(ev) {
        if (ev && (ev.note || "").indexOf("<spring>") >= 0) return null;
        return ev;
    });
    const used = new Set();
    map.events.forEach(function(ev) {
        if (ev) used.add(ev.x + "," + ev.y);
    });
    const key = x + "," + y;
    if (used.has(key) || !walkable(map, flags, x, y)) {
        throw new Error((map.displayName || map.note || "map") + " 泉水不能放在 " + key);
    }
    let maxId = 0;
    map.events.forEach(function(ev) {
        if (ev && ev.id > maxId) maxId = ev.id;
    });
    maxId += 1;
    const ev = springEvent(x, y);
    ev.id = maxId;
    map.events[maxId] = ev;
}

function patchIntro(map) {
    const intro = map.events.find(function(ev) { return ev && ev.name === "開場說明"; });
    if (!intro) return;
    intro.pages[0].list.forEach(function(command) {
        if (command.code !== 401) return;
        const line = String(command.parameters[0]);
        if (line.indexOf("血包按 G") >= 0) {
            command.parameters[0] = "血包按 G。泉水按 E，45 秒才能再用。沒被打到時，HP 每秒回復 1 點。";
        }
    });
}

function patchSystem() {
    const system = readJson("data/System.json");
    function nameAt(list, index, text) {
        while (list.length <= index) list.push("");
        if (!list[index]) list[index] = text;
    }
    nameAt(system.variables, 75, "泉水結果");
    nameAt(system.variables, 76, "泉水回復量");
    nameAt(system.variables, 77, "泉水剩餘秒");
    fs.writeFileSync(path.join(root, "data/System.json"), JSON.stringify(system));
}

function main() {
    const tilesets = readJson("data/Tilesets.json");
    const spots = {
        1: [6, 22],
        4: [6, 22],
        5: [28, 26],
        6: [28, 22],
        7: [6, 22],
        69: [16, 12]
    };
    Object.keys(spots).forEach(function(id) {
        const file = "data/Map" + String(id).padStart(3, "0") + ".json";
        const map = readJson(file);
        addSpring(map, tilesets[map.tilesetId].flags, spots[id][0], spots[id][1]);
        if (Number(id) === 1) patchIntro(map);
        const pretty = Number(id) === 69;
        const text = pretty ? JSON.stringify(map, null, 2) + "\n" : JSON.stringify(map);
        fs.writeFileSync(path.join(root, file), text);
    });
    patchSystem();
    console.log("springs added");
}

main();
