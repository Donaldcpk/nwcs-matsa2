#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");

function read(rel) {
    return JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
}
function write(rel, data) {
    const file = path.join(root, rel);
    const pretty = fs.readFileSync(file, "utf8").startsWith("{\n");
    fs.writeFileSync(file, pretty ? JSON.stringify(data, null, 2) + "\n" : JSON.stringify(data));
}

function endCmd() {
    return { code: 0, indent: 0, parameters: [] };
}
function text(lines, indent) {
    const list = [{ code: 101, indent: indent || 0, parameters: ["", 0, 0, 2, ""] }];
    lines.forEach(function(line) {
        list.push({ code: 401, indent: indent || 0, parameters: [line] });
    });
    return list;
}
function script(body, indent) {
    return { code: 355, indent: indent || 0, parameters: [body] };
}

const system = read("data/System.json");
system.skillTypes = ["", "魔法", "技能", "體術", "冰霜", "火焰", "傳送"];
system.magicSkills = [1, 4, 5, 6];
system.variables[79] = "選定年級";
system.variables[81] = "答題回饋";
system.variables[82] = "答題金幣";
system.variables[83] = "連對提示";
system.switches[47] = "火匕首已結業";
write("data/System.json", system);

const skills = read("data/Skills.json");
const renamed = {
    2: ["火匕首", "朝前方射出火匕首。想拉開距離時用。消耗 15 MP。"],
    3: ["火盤", "向前飛出再飛回來。消耗 20 MP。"],
    5: ["冰霜", "射出慢速冰花，碰到會炸開。消耗 20 MP。"],
    11: ["傳送", "朝正在走的方向瞬移。被圍住時用。消耗 15 MP。"]
};
Object.keys(renamed).forEach(function(id) {
    skills[id].name = renamed[id][0];
    skills[id].description = renamed[id][1];
});
write("data/Skills.json", skills);

const weapons = read("data/Weapons.json");
weapons[2].price = 100;
weapons[2].name = "長劍";
weapons[2].description = "和短劍一樣是近戰，攻擊更高。";
write("data/Weapons.json", weapons);

const items = read("data/Items.json");
items[7].price = 20;
write("data/Items.json", items);

const hudPath = path.join(root, "js/Hendrix_HUD_Designer_Data.json");
const hud = JSON.parse(fs.readFileSync(hudPath, "utf8"));
const keys = { "Skill 1": ["Q", "RB"], "Skill 2": ["C", "RT"], "Skill 3": ["F", "LB"] };
const slots = Array.isArray(hud) ? hud : hud.elements || hud.items || [];
const list = Array.isArray(hud) ? hud : slots;
list.forEach(function(el) {
    if (!el || !keys[el.hotbarSlotName]) return;
    el.hotbarKeyboard = keys[el.hotbarSlotName][0];
    el.hotbarGamepad = keys[el.hotbarSlotName][1];
});
fs.writeFileSync(hudPath, JSON.stringify(hud, null, 2) + "\n");

function mapPath(id) {
    return "data/Map" + String(id).padStart(3, "0") + ".json";
}

[1, 4, 5, 6, 7].forEach(function(id) {
    const map = read(mapPath(id));
    map.events.forEach(function(ev) {
        if (!ev || !ev.note) return;
        if (ev.note.indexOf("<enemy>") >= 0) ev.note = ev.note.replace(/\s*<hideHP>/g, "");
        if (ev.name === "Slime") ev.note = addLv(ev.note, 1);
        if (ev.name === "Fire Bat") ev.note = addLv(ev.note, ev.y < 8 ? 2 : 3);
        if (ev.name === "Scorpion") ev.note = addLv(ev.note, 3);
        if (ev.name === "Ghost") ev.note = addLv(ev.note, 3);
        if (ev.name === "Fire Mage") ev.note = addLv(ev.note, 4);
        if (ev.name === "Ice Queen") ev.note = addLv(ev.note, 4);
        if (ev.name === "Demon Bat") ev.note = addLv(ev.note, id === 7 ? 5 : 5);
        if (ev.note.indexOf("<boss>") >= 0) ev.note = addLv(ev.note, 8);
        ev.pages.forEach(function(page) {
            const list = page.list;
            if (!list.some(function(c) { return c.code === 357 && c.parameters[1] === "getQuestion"; })) return;
            for (let i = list.length - 1; i >= 0; i--) {
                const c = list[i];
                if (c.code === 122 && [980, 989, 990].indexOf(c.parameters[0]) >= 0) list.splice(i, 1);
            }
            if (!list.some(function(c) { return c.code === 355 && String(c.parameters[0]).indexOf("MATH_prepareMapQuiz") >= 0; })) {
                const at = list.findIndex(function(c) { return c.code === 357 && c.parameters[1] === "getQuestion"; });
                list.splice(at, 0, script("MATH_prepareMapQuiz();"));
            }
            list.forEach(function(c) {
                if (c.code !== 401) return;
                if (String(c.parameters[0]).indexOf("答對了") === 0) {
                    c.parameters[0] = "答對了。\\V[82] \\V[83]";
                }
                if (String(c.parameters[0]).indexOf("答錯了") === 0) {
                    c.parameters[0] = "\\V[81]";
                }
            });
            if (list.some(function(c) { return c.code === 201; }) &&
                !list.some(function(c) { return c.code === 355 && String(c.parameters[0]).indexOf("MATH_onMapClear") >= 0; })) {
                list.unshift(script("MATH_onMapClear();"));
            }
        });
    });
    if (id === 6) {
        const chest = map.events.filter(function(ev) { return ev && (ev.note || "").indexOf("<hpPack>") >= 0; })[0];
        if (chest && !chest.pages[0].list.some(function(c) { return c.code === 355 && String(c.parameters[0]).indexOf("長劍") >= 0; })) {
            chest.pages[0].list.unshift(script("if (!$gameParty.hasItem($dataWeapons[2], true)) { $gameParty.gainItem($dataWeapons[2], 1); $gameMessage.add('得到長劍。和短劍一樣是近戰，攻擊更高。'); }"));
        }
    }
    if (id === 7) addExtraBoss(map);
    write(mapPath(id), map);
});

function addLv(note, level) {
    if (/<lv:\s*\d+/i.test(note)) return note.replace(/<lv:\s*\d+>/i, "<lv: " + level + ">");
    return (note.trim() + " <lv: " + level + ">").trim();
}

function addExtraBoss(map) {
    if (map.events.some(function(ev) { return ev && ev.name === "額外試煉"; })) return;
    const boss = map.events.find(function(ev) { return ev && (ev.note || "").indexOf("<boss>") >= 0; });
    const copy = JSON.parse(JSON.stringify(boss));
    const id = map.events.reduce(function(max, ev) { return Math.max(max, ev ? ev.id : 0); }, 0) + 1;
    copy.id = id;
    copy.name = "額外試煉";
    copy.x = 4;
    copy.y = 18;
    copy.note = "<hp: 160> <lv: 5> <enemy>";
    const fight = JSON.parse(JSON.stringify(boss.pages[1]));
    fight.conditions.switch1Valid = false;
    const death = JSON.parse(JSON.stringify(boss.pages[4]));
    death.list = death.list.filter(function(c) {
        return !(c.code === 121 && (c.parameters[0] === 41 || c.parameters[0] === 17));
    });
    death.list.forEach(function(c) {
        if (c.code === 401 && String(c.parameters[0]).indexOf("守護者") >= 0) c.parameters[0] = "額外試煉結束了。";
        if (c.code === 401 && String(c.parameters[0]).indexOf("光門") >= 0) c.parameters[0] = "這不是主線，北門還是照原來的辦法開。";
    });
    copy.pages = [fight, death];
    map.events.push(copy);
    const signId = id + 1;
    map.events.push({
        id: signId,
        name: "額外試煉說明",
        note: "",
        x: 6,
        y: 18,
        pages: [{
            conditions: blankConditions(),
            directionFix: true,
            image: { tileId: 0, characterName: "", characterIndex: 0, direction: 2, pattern: 1 },
            list: text(["西邊是額外試煉，不走也過得了主線。"]).concat([endCmd()]),
            moveFrequency: 3,
            moveRoute: { list: [{ code: 0, parameters: [] }], repeat: true, skippable: false, wait: false },
            moveSpeed: 3,
            moveType: 0,
            priorityType: 1,
            stepAnime: false,
            through: false,
            trigger: 0,
            walkAnime: false
        }]
    });
}

function blankConditions() {
    return {
        actorId: 1, actorValid: false, itemId: 1, itemValid: false,
        selfSwitchCh: "A", selfSwitchValid: false, switch1Id: 1, switch1Valid: false,
        switch2Id: 1, switch2Valid: false, variableId: 1, variableValid: false, variableValue: 0
    };
}

let raw3 = fs.readFileSync(path.join(root, "data/Map003.json"), "utf8");
raw3 = raw3.replace('"<enemy> <hideHP>"', '"<enemy>"');
fs.writeFileSync(path.join(root, "data/Map003.json"), raw3);

const village = read("data/Map069.json");
function ev(id) { return village.events.find(function(e) { return e && e.id === id; }); }

function replaceTalk(event, lines, face) {
    const list = text(lines);
    if (face) list[0].parameters = face;
    event.pages[0].list = list.concat([endCmd()]);
    event.pages[0].image.characterName = event.pages[0].image.characterName;
}

const soldier = ev(9);
soldier.name = "村口旅人";
soldier.pages[0].list = text([
    "村子可以休息。北面走出缺口，就是試煉門廳。",
    "武器和血包在旁邊的商店。學技能要去學堂找數學導師。"
]);
soldier.pages[0].list[0].parameters = ["People1", 0, 0, 2, ""];

const fairy = ev(16);
fairy.name = "路標";
fairy.pages[0].image.characterName = "People1";
fairy.pages[0].image.characterIndex = 3;
fairy.pages[0].list = text([
    "E 對話。空白鍵衝刺。手掣：A 對話，LT 衝刺。",
    "學堂的導師會教技能。按 Tab 放進快捷欄，再用 Q、C、F。"
]);

const cleric = ev(21);
cleric.name = "村民";
cleric.pages[0].image.characterName = "People1";
cleric.pages[0].image.characterIndex = 5;
cleric.pages[0].list = text(["我在村裡做事。你要休息的話，泉水就在旁邊。"]);

const goblin = ev(22);
goblin.name = "村民";
goblin.pages[0].image.characterName = "People1";
goblin.pages[0].image.characterIndex = 6;
goblin.pages[0].list = text(["這裡是村子。主線在試煉塔，不急著走。"]);

const shop = ev(23);
shop.name = "商店";
shop.pages[0].image.characterName = "People1";
shop.pages[0].image.characterIndex = 2;
shop.pages[0].list = [script("MATH_openShop();"), endCmd()];

const sign = ev(24);
sign.name = "入口說明";
sign.pages[0].list = text(["E 對話。空白鍵衝刺。手掣：A 對話，LT 衝刺。"]);

const dummy = ev(25);
dummy.name = "練習假人";
dummy.pages[0].list = text(["我是練習假人。學堂教完的技能，可以對我放。"]);

const orb = ev(19);
orb.name = "學堂告示";
orb.pages[0].list = text(["技能要在學堂跟數學導師學。碰這裡不會直接學會。"]);
orb.pages[0].list.push(endCmd());

const ammo = ev(10);
ammo.name = "空箱";
ammo.pages[0].list = text(["這口箱子是空的。"]).concat([endCmd()]);
const gold = ev(11);
gold.name = "空箱";
gold.pages[0].list = text(["這口箱子是空的。"]).concat([endCmd()]);

const north = ev(35);
north.pages[0].list = text([
    "往北走出缺口，會進試煉門廳。",
    "打怪按 U 或滑鼠左鍵。答題按 E，找發光水晶。",
    "主線如果要從頭玩，請用開始地圖試煉坡。"
]);

const quiz = ev(34);
quiz.pages[0].list = []
    .concat([script("MATH_beginQuizPause();")])
    .concat(text(["練習石。可以選練習、挑戰或試題。不算主線的 3 題。"]))
    .concat([{ code: 102, indent: 0, parameters: [["練習", "挑戰", "試題"], -1, 0, 2, 0] }])
    .concat([
        { code: 402, indent: 0, parameters: [0] },
        script("MATH_preparePracticeQuiz(1);", 1),
        { code: 402, indent: 0, parameters: [1] },
        script("MATH_preparePracticeQuiz(2);", 1),
        { code: 402, indent: 0, parameters: [2] },
        script("MATH_preparePracticeQuiz(3);", 1),
        { code: 404, indent: 0, parameters: [] }
    ])
    .concat([{ code: 357, indent: 0, parameters: ["MZQuizzer", "getQuestion", "出題", {}] }])
    .concat([
        { code: 111, indent: 0, parameters: [0, 991, 0] },
        { code: 101, indent: 1, parameters: ["", 0, 0, 2, ""] },
        { code: 401, indent: 1, parameters: ["答對了。\\V[82] \\V[83]"] },
        { code: 0, indent: 1, parameters: [] },
        { code: 411, indent: 0, parameters: [] },
        { code: 101, indent: 1, parameters: ["", 0, 0, 2, ""] },
        { code: 401, indent: 1, parameters: ["\\V[81]"] },
        { code: 0, indent: 1, parameters: [] },
        { code: 412, indent: 0, parameters: [] },
        endCmd()
    ]);

village.events.forEach(function(event) {
    if (!event || !event.note) return;
    if (event.note.indexOf("<enemy>") >= 0) event.note = event.note.replace(/\s*<hideHP>/g, "");
});

const teacherId = village.events.reduce(function(max, event) { return Math.max(max, event ? event.id : 0); }, 0) + 1;
village.events.push({
    id: teacherId,
    name: "數學導師",
    note: "<school>",
    x: 20,
    y: 16,
    pages: [{
        conditions: blankConditions(),
        directionFix: true,
        image: { tileId: 0, characterName: "People4", characterIndex: 1, direction: 2, pattern: 1 },
        list: [script("MATH_schoolInteract(this);"), endCmd()],
        moveFrequency: 3,
        moveRoute: { list: [{ code: 0, parameters: [] }], repeat: true, skippable: false, wait: false },
        moveSpeed: 3,
        moveType: 0,
        priorityType: 1,
        stepAnime: false,
        through: false,
        trigger: 0,
        walkAnime: false
    }]
});
village.events.push({
    id: teacherId + 1,
    name: "學堂",
    note: "",
    x: 20,
    y: 15,
    pages: [{
        conditions: blankConditions(),
        directionFix: true,
        image: { tileId: 0, characterName: "", characterIndex: 0, direction: 2, pattern: 1 },
        list: text(["這裡是學堂。按 E 跟數學導師上課。"]).concat([endCmd()]),
        moveFrequency: 3,
        moveRoute: { list: [{ code: 0, parameters: [] }], repeat: true, skippable: false, wait: false },
        moveSpeed: 3,
        moveType: 0,
        priorityType: 1,
        stepAnime: false,
        through: false,
        trigger: 0,
        walkAnime: false
    }]
});

write("data/Map069.json", village);
console.log("school loop data written", "teacher", teacherId);
