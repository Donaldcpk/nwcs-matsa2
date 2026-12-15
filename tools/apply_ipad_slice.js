#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");

function read(rel) {
    return JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
}

function write(rel, data) {
    fs.writeFileSync(path.join(root, rel), JSON.stringify(data) + "\n");
}

function mapPath(id) {
    return "data/Map" + String(id).padStart(3, "0") + ".json";
}

const tilesets = read("data/Tilesets.json");

function walkable(map, x, y) {
    const flags = tilesets[map.tilesetId].flags;
    if (x < 0 || y < 0 || x >= map.width || y >= map.height) return false;
    for (let z = 0; z < 4; z++) {
        const tile = map.data[z * map.width * map.height + y * map.width + x];
        const flag = flags[tile] || 0;
        if ((flag & 0x10) !== 0) continue;
        if ((flag & 0x0f) !== 0) return false;
    }
    return true;
}

function blankConditions() {
    return {
        actorId: 1, actorValid: false, itemId: 1, itemValid: false,
        selfSwitchCh: "A", selfSwitchValid: false,
        switch1Id: 1, switch1Valid: false, switch2Id: 1, switch2Valid: false,
        variableId: 1, variableValid: false, variableValue: 0
    };
}

function endCmd() {
    return { code: 0, indent: 0, parameters: [] };
}

function textBlock(lines) {
    const list = [{ code: 101, indent: 0, parameters: ["", 0, 0, 2, ""] }];
    lines.forEach(function(line) {
        list.push({ code: 401, indent: 0, parameters: [line] });
    });
    return list;
}

function page(list, trigger, conditionPatch) {
    return {
        conditions: Object.assign(blankConditions(), conditionPatch || {}),
        directionFix: false,
        image: { tileId: 0, characterName: "", direction: 2, pattern: 1, characterIndex: 0 },
        list: list.concat([endCmd()]),
        moveFrequency: 3,
        moveRoute: { list: [{ code: 0, parameters: [] }], repeat: true, skippable: false, wait: false },
        moveSpeed: 3,
        moveType: 0,
        priorityType: 0,
        stepAnime: false,
        through: true,
        trigger: trigger,
        walkAnime: false
    };
}

function usedTiles(map) {
    const used = new Set();
    map.events.forEach(function(ev) {
        if (ev) used.add(ev.x + "," + ev.y);
    });
    return used;
}

function freeTile(map, used) {
    for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
            const key = x + "," + y;
            if (!used.has(key)) {
                used.add(key);
                return [x, y];
            }
        }
    }
    throw new Error("地圖沒有空格可以放故事");
}

function upsert(map, used, spec) {
    const found = map.events.find(function(ev) { return ev && ev.name === spec.name; });
    let id;
    let x;
    let y;
    if (found) {
        id = found.id;
        x = found.x;
        y = found.y;
    } else {
        id = 1;
        map.events.forEach(function(ev) {
            if (ev && ev.id >= id) id = ev.id + 1;
        });
        const spot = freeTile(map, used);
        x = spot[0];
        y = spot[1];
        while (map.events.length <= id) map.events.push(null);
    }
    map.events[id] = {
        id: id,
        name: spec.name,
        note: spec.note || "",
        pages: spec.pages,
        x: x,
        y: y
    };
}

function replaceText(map, pairs) {
    map.events.forEach(function(ev) {
        if (!ev) return;
        ev.pages.forEach(function(pg) {
            pg.list.forEach(function(cmd) {
                if ((cmd.code === 401 || cmd.code === 101) && typeof cmd.parameters[0] === "string") {
                    pairs.forEach(function(pair) {
                        cmd.parameters[0] = cmd.parameters[0].split(pair[0]).join(pair[1]);
                    });
                }
            });
        });
    });
}

function setEventText(map, name, lines) {
    const ev = map.events.find(function(row) { return row && row.name === name; });
    if (!ev) throw new Error("找不到事件 " + name);
    ev.pages[0].list = textBlock(lines).concat([endCmd()]);
    return ev;
}

function requireSwitch(ev, switchId) {
    const page = ev.pages[0];
    page.conditions.switch1Id = switchId;
    page.conditions.switch1Valid = true;
}

function scriptPage(body) {
    return page([{ code: 355, indent: 0, parameters: [body] }], 4);
}

function storyWave(yMax, switchId, lines) {
    const adds = lines.map(function(line) {
        return "$gameMessage.add(" + JSON.stringify(line) + ");";
    }).join("");
    const body = [
        "if ($gameMessage.isBusy() || ($gameMap._interpreter && $gameMap._interpreter.isRunning())) { this._waitCount = 10; this._index--; }",
        "else if ($gamePlayer.y > " + yMax + ") { this._waitCount = 10; this._index--; }",
        "else { " + adds + " $gameSwitches.setValue(" + switchId + ", true); $gameSelfSwitches.setValue([this._mapId, this._eventId, 'A'], true); }"
    ].join(" ");
    return [
        scriptPage(body),
        page([], 0, { selfSwitchValid: true, selfSwitchCh: "A" })
    ];
}

function storyOnce(lines, storyId) {
    const list = [{ code: 108, indent: 0, parameters: ["<story:" + storyId + ">"] }].concat(textBlock(lines));
    list.push({ code: 123, indent: 0, parameters: ["A", 0] });
    return [
        page(list, 3),
        page([], 0, { selfSwitchValid: true, selfSwitchCh: "A" })
    ];
}

function tutorialList() {
    function cmd(code, indent, parameters) {
        return { code: code, indent: indent, parameters: parameters };
    }
    function show(lines) {
        const list = [cmd(101, 0, ["", 0, 0, 2, ""])];
        lines.forEach(function(line) { list.push(cmd(401, 0, [line])); });
        return list;
    }
    function gate(value, body) {
        return [cmd(111, 0, [1, 78, 0, value, 0])].concat(body.map(function(row) {
            return cmd(row.code, row.indent + 1, row.parameters);
        })).concat([cmd(0, 1, []), cmd(412, 0, [])]);
    }
    const parts = [];
    parts.push(cmd(108, 0, ["<story:slope>"]));
    parts.push.apply(parts, gate(0, show([
        "試煉坡先只放一種怪物：史萊姆。同一種先數清楚，才不會搞混。",
        "次序是：先靠近，再按攻擊。血不夠才按血包。這和先乘除、後加減一樣，次序不能亂。"
    ]).concat([cmd(122, 0, [78, 78, 0, 0, 1])])));
    parts.push.apply(parts, gate(1, show([
        "手指按在畫面左半邊，搖桿會出現在附近。右邊最大的鍵是攻擊。",
        "右邊還有血包、技1、技2、技3。一共五顆，沒有第六顆。技能要等學堂教完才放得出來。",
        "先用搖桿走出幾步。"
    ]).concat([cmd(122, 0, [78, 78, 0, 0, 2])])));
    parts.push.apply(parts, gate(2, [cmd(355, 0, [
        "if (Math.abs($gamePlayer.x - 16) + Math.abs($gamePlayer.y - 22) >= 3) { $gameVariables.setValue(78, 3); }"
    ])]));
    parts.push.apply(parts, gate(3, show([
        "看到史萊姆就走近，按畫面的「攻擊」。",
        "先打倒一隻。"
    ]).concat([cmd(122, 0, [78, 78, 0, 0, 4])])));
    parts.push.apply(parts, gate(4, [cmd(355, 0, [
        "var left = 0; $gameMap.events().forEach(function(e){ if (e && e.event() && e.event().name === \"Slime\" && !e._erased) left++; }); if (left < 8) { $gameVariables.setValue(78, 5); }"
    ])]));
    parts.push.apply(parts, gate(5, show([
        "血包鍵會寫著還剩幾個。按一下就用。",
        "泉水已經封了，不會再免費回血。要補血就用血包，或之後去商店買。"
    ]).concat([cmd(122, 0, [78, 78, 0, 0, 6])])));
    parts.push.apply(parts, gate(6, show([
        "發光的水晶是證題石。走過去點一下，再點一個答案。",
        "這張圖要答對 3 題。"
    ]).concat([cmd(122, 0, [78, 78, 0, 0, 7])])));
    parts.push.apply(parts, gate(7, [cmd(355, 0, [
        "if ($gameSystem._mathQuizOpened && !$gameMessage.isBusy() && !($gameTemp && $gameTemp._mzqCombatPause)) { $gameVariables.setValue(78, 8); }"
    ])]));
    parts.push.apply(parts, gate(8, show([
        "清光這張圖的史萊姆，並答對 3 題，北邊的門會開。",
        "門會先帶你去村子。學堂是主線，四課可以一次上完，技能會裝上右邊的鍵。"
    ]).concat([
        cmd(122, 0, [78, 78, 0, 0, 9]),
        cmd(121, 0, [46, 46, 0])
    ])));
    parts.push(endCmd());
    return parts;
}

function villageLanding(map) {
    const blocked = new Set();
    map.events.forEach(function(ev) {
        if (ev) blocked.add(ev.x + "," + ev.y);
    });
    const candidates = [[23, 4], [23, 5], [21, 4], [22, 4], [23, 3], [20, 5], [21, 5]];
    for (let i = 0; i < candidates.length; i++) {
        const x = candidates[i][0];
        const y = candidates[i][1];
        if (walkable(map, x, y) && !blocked.has(x + "," + y)) return [x, y];
    }
    throw new Error("村子沒有可站的入口");
}

const TEXT = [
    ["走近後按 U 或滑鼠左鍵攻擊。", "走近後按畫面的「攻擊」。"],
    ["發光水晶那裡按 E。", "走到發光水晶旁邊點一下。"],
    ["按 G 使用。血包回復 50 HP，大血包回復 100 HP。", "按畫面的血包鍵，上面有剩餘數量。血包回 50，大血包回 100。"],
    ["短劍用 U 攻擊。證題石按 E。空白鍵衝刺。", "短劍按「攻擊」。證題石走過去點一下。接了鍵盤時，空白鍵可以衝刺。"],
    ["按確定選一個答案。", "點一個答案。"],
    ["打怪按 U 或滑鼠左鍵。答題按 E，找發光水晶。", "打怪按「攻擊」。答題就走到發光水晶旁邊點一下。"],
    ["E 或叉（×）可以對話。空白鍵或 L3 衝刺。", "走到人旁邊點一下就能說話。接了鍵盤時，空白鍵可以衝刺。"],
    ["用空白鍵衝刺躲開。", "用鍵盤空白鍵衝刺躲開。"],
    ["西門通往村子，可以去休息。主線往北，上塔。", "西門可以回村子買血包、上剩下的課。主線往北，上塔。"],
    ["試煉門廳。從這裡正式進塔。西門出去是村子，可以休息，現在不必去。", "試煉門廳。未知數會在幽靈之後出現。西門可以回村子。"],
    ["技能要在學堂跟數學導師學。碰這裡不會直接學會。", "技能要在學堂跟數學導師學。四課可以這一次上完，而且會直接裝上技能鍵。"],
    ["我是練習假人。學堂教完的技能，可以對我放。", "我是練習假人。學堂教完的技能，走到我旁邊，按右邊的技能鍵。"]
];

const maps = {};
[1, 4, 5, 6, 7, 69].forEach(function(id) {
    maps[id] = read(mapPath(id));
    replaceText(maps[id], TEXT);
});

const guide = maps[1].events.find(function(ev) { return ev && ev.name === "試煉引導"; });
guide.note = "<story:slope>";
guide.pages[0].list = tutorialList();

const door1 = maps[1].events.find(function(ev) { return ev && ev.name === "北門"; });
door1.pages[0].list.forEach(function(cmd) {
    if (cmd.code === 201 && cmd.parameters[1] === 4) {
        const land = villageLanding(maps[69]);
        cmd.parameters[1] = 69;
        cmd.parameters[2] = land[0];
        cmd.parameters[3] = land[1];
        cmd.parameters[4] = 2;
    }
});

[1, 4, 5, 6, 7, 69].forEach(function(id) {
    maps[id].events.forEach(function(ev) {
        if (!ev) return;
        if ((ev.note || "").indexOf("<spring>") < 0 && ev.name !== "回復之泉") return;
        ev.pages.forEach(function(pg) {
            pg.list = [
                { code: 355, indent: 0, parameters: ["MATH_useSpring();"] },
                endCmd()
            ];
        });
    });
});

setEventText(maps[4], "告示", [
    "環塔林徑。先遇到的是地面上的蠍子，那是負方向。",
    "再往北，火蝕蝠才出現，那是正方向。清光兩邊並答對 3 題，才能往北。"
]);
setEventText(maps[5], "告示", [
    "試煉門廳在練代數。先看到的幽靈是已知數。",
    "往裡走，火法師才出現，那是未知數。北門要兩種都打倒，並答對 3 題。"
]);
setEventText(maps[6], "告示", [
    "塔基岩道在看成長。冰女王是原來的數量。",
    "再往裡，魔蝠才出現。牠們叫出來的小蝙蝠會傷人，但不算進北門。",
    "北門進去就是塔頂。"
]);
setEventText(maps[7], "告示", [
    "這裡是塔頂。要同時滿足條件：答對 3 題，中間的門才開。",
    "只打贏或只答題都不夠。門後是天使首領，用鍵盤空白鍵衝刺躲開八招。"
]);
setEventText(maps[69], "村口旅人", [
    "村子是主線上的工具站，不是可以跳過的側門。",
    "學堂教技能並裝上技能鍵。商店用金幣換血、魔力和長劍。"
]);
setEventText(maps[69], "學堂", [
    "這裡是學堂。走到數學導師旁邊點一下就能上課。四課可以這一次上完。"
]);
setEventText(maps[69], "北口說明", [
    "第一課上完再往北。第一次會去環塔林徑。",
    "之後若從門廳回來，這條路會送你回門廳。"
]);
setEventText(maps[69], "路標", [
    "手指按在畫面左半邊，搖桿會出現在附近。",
    "右邊五顆是血包、攻擊和三個技能。沒有第六顆。",
    "三個技能鍵會放出學堂教的技能。血包鍵上有剩餘數量。"
]);

const trial = setEventText(maps[7], "額外試煉說明", [
    "西邊是額外試煉，不走也過得了主線。",
    "這是優化：走位和血量只能先顧一邊。先想清楚要省血，還是省時間。"
]);
trial.note = "<story:optimize>";

const light = maps[7].events.find(function(ev) { return ev && ev.name === "光門"; });
light.note = "<story:recheck>";
light.pages.forEach(function(pg) {
    pg.list.forEach(function(cmd) {
        if (cmd.code === 401 && cmd.parameters[0].indexOf("這一輪主線") >= 0) {
            cmd.parameters[0] = "光門在做驗算：首領倒下，條件才全部成立。碰這裡會送你回試煉坡，再走一遍就像把答案代回原式。";
        }
    });
});

const bossDoor = maps[7].events.find(function(ev) { return ev && ev.name === "首領之門"; });
bossDoor.pages[0].list = [
    { code: 355, indent: 0, parameters: ["MATH_enterBossArena();"] },
    endCmd()
];
bossDoor.pages[0].trigger = 0;

const quiz7 = maps[7].events.find(function(ev) { return ev && ev.name === "答題石"; });
quiz7.pages[0].list.forEach(function(cmd) {
    if (cmd.code === 111 && cmd.parameters[0] === 1 && cmd.parameters[1] === 45) {
        cmd.parameters = [1, 45, 0, 3, 1];
    }
});

maps[4].events.forEach(function(ev) {
    if (ev && ev.name === "Fire Bat") requireSwitch(ev, 51);
});
maps[5].events.forEach(function(ev) {
    if (ev && ev.name === "Fire Mage") requireSwitch(ev, 52);
});
maps[6].events.forEach(function(ev) {
    if (ev && ev.name === "Demon Bat") requireSwitch(ev, 53);
});

const exit = maps[69].events.find(function(ev) { return ev && ev.name === "Transfer (Mountain Village)"; });
exit.pages[0].list = [
    { code: 355, indent: 0, parameters: ["MATH_leaveVillage(this);"] },
    endCmd()
];
exit.pages[0].trigger = 1;
exit.pages[0].through = true;

const shop = maps[69].events.find(function(ev) { return ev && ev.name === "商店"; });
shop.note = "<story:shop>";
shop.pages[0].list = [
    { code: 355, indent: 0, parameters: ["MATH_shopTalk(this);"] },
    endCmd()
];

const teacher = maps[69].events.find(function(ev) { return ev && ev.name === "數學導師"; });
if (teacher.note.indexOf("<story:academy>") < 0) {
    teacher.note = (teacher.note ? teacher.note + "\n" : "") + "<story:academy>";
}

maps[69].displayName = "示範村";

const used = {};
[4, 5, 6, 7, 69].forEach(function(id) { used[id] = usedTiles(maps[id]); });

upsert(maps[4], used[4], {
    name: "故事：有向數",
    note: "<story:signed>",
    pages: storyOnce([
        "環塔林徑用有向數。地面的蠍子是負方向，會貼著地面向你過來。",
        "先處理負數。空中的火蝕蝠還沒有出現。"
    ], "signed")
});
upsert(maps[4], used[4], {
    name: "故事：有向數續",
    note: "<story:signed>",
    pages: storyWave(16, 51, [
        "你已經走進負數這一側。再往北，火蝕蝠是正方向，從上面來。",
        "正負先分開，才不會同時被兩邊夾住。北門要兩種都打倒。"
    ])
});
upsert(maps[5], used[5], {
    name: "故事：代數",
    note: "<story:algebra>",
    pages: storyOnce([
        "試煉門廳是代數。幽靈是你看得見的數，先對付已知。",
        "火法師是未知數，現在還不在這條路上。"
    ], "algebra")
});
upsert(maps[5], used[5], {
    name: "故事：代數續",
    note: "<story:algebra>",
    pages: storyWave(18, 52, [
        "已知數先出現了。再往裡，火法師才從暗處出來，牠們是未知數。",
        "已知處理完，才把未知數放進式子。北門要等兩種都倒下。"
    ])
});
upsert(maps[6], used[6], {
    name: "故事：成長",
    note: "<story:growth>",
    pages: storyOnce([
        "塔基岩道在看成長。冰女王是原來的數量，先看清底數。",
        "魔蝠是成長率，現在還沒加入。"
    ], "growth")
});
upsert(maps[6], used[6], {
    name: "故事：成長續",
    note: "<story:growth>",
    pages: storyWave(14, 53, [
        "底數你已經看到了。魔蝠是成長率，現在才出現，而且會再叫出小蝙蝠。",
        "小蝙蝠會傷你，但不算進北門。成長會把問題變多，原來的冰女王和魔蝠都要打倒。"
    ])
});
upsert(maps[7], used[7], {
    name: "故事：多條件",
    note: "<story:constraints>",
    pages: storyOnce([
        "塔頂要同時滿足多個條件。水晶答對 3 題，中間的首領之門才開。",
        "只打贏，或只答題，都不夠。條件要一起成立，才見得到真正的首領。"
    ], "constraints")
});
upsert(maps[69], used[69], {
    name: "故事：工具",
    note: "<story:tools>",
    pages: storyOnce([
        "村子是工具站，就在主線上。學堂把技能裝進右邊的鍵，商店用金幣換血和武器。",
        "泉水已經封了。回血是你自己的決定，不是站著就會好。"
    ], "tools")
});

[1, 4, 5, 6, 7, 69].forEach(function(id) {
    write(mapPath(id), maps[id]);
});

const items = read("data/Items.json");
items[7].description = "回復 50 點 HP。按畫面的血包鍵使用，鍵上會顯示剩餘數量。";
items[8].description = "回復 100 點 HP。一次回得比血包多，每一點比較貴。";
items[8].price = 40;
items[11] = {
    id: 11,
    animationId: 41,
    consumable: true,
    damage: { critical: false, elementId: 0, formula: "0", type: 0, variance: 20 },
    description: "回復 40 點 MP。技能不夠魔力時用。",
    effects: [{ code: 12, dataId: 0, value1: 0, value2: 40 }],
    hitType: 0,
    iconIndex: 176,
    itypeId: 1,
    name: "魔力藥",
    note: "",
    occasion: 0,
    price: 25,
    repeats: 1,
    scope: 11,
    speed: 0,
    successRate: 100,
    tpGain: 0
};
write("data/Items.json", items);

const weapons = read("data/Weapons.json");
weapons[1].name = "短劍";
weapons[1].description = "一開始就裝備的短劍。按攻擊鍵揮砍。";
weapons[2].description = "和短劍一樣是近戰，攻擊更高。要花 100 金，就會少買幾次藥。";
write("data/Weapons.json", weapons);

console.log("ipad slice maps, items, weapons updated");
console.log("village landing", door1.pages[0].list.filter(function(cmd) { return cmd.code === 201; })[0].parameters);
