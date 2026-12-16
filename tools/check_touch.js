#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const path = require("path");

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

const plugins = fs.readFileSync(path.join(root, "js/plugins.js"), "utf8");
check("外掛清單有 mathTouch", /"name"\s*:\s*"mathTouch"/.test(plugins));
check("外掛清單有 mathTouchAim", /"name"\s*:\s*"mathTouchAim"/.test(plugins));
const touchSrc = fs.readFileSync(path.join(root, "js/plugins/mathTouch.js"), "utf8");
check("攻擊鍵不再等半秒計時", !/touchBlockUntil|setTimeout|setInterval/.test(touchSrc));
check("搖桿沒有釘死在 24,376", !/STICK\s*=\s*\{\s*x:\s*24/.test(touchSrc));

const harness = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>touch harness</title></head>
<body style="margin:0">
<canvas id="game" width="1280" height="720" style="position:absolute;left:0;top:0;width:1280px;height:720px"></canvas>
<script>
window.MATH_touchForce = true;
window.keyboard = { u: false, q: false, c: false, f: false, g: false };
window.__timeouts = 0;
const _setTimeout = window.setTimeout.bind(window);
window.setTimeout = function() {
    window.__timeouts += 1;
    return _setTimeout.apply(null, arguments);
};
function Scene_Map() { this.children = []; }
Scene_Map.prototype.isActive = function() { return this._active !== false; };
Scene_Map.prototype.isStarted = function() { return true; };
Scene_Map.prototype.update = function() { this._baseUpdates = (this._baseUpdates || 0) + 1; };
Scene_Map.prototype.stop = function() {};
Scene_Map.prototype.start = function() {};
Scene_Map.prototype.isMenuCalled = function() {
    return !!(window.TouchInput && TouchInput.isCancelled && TouchInput.isCancelled());
};
window.Scene_Map = Scene_Map;
window.Graphics = { boxWidth: 1280, boxHeight: 720, width: 1280, height: 720 };
window.SceneManager = {
    _scene: null,
    updateInputData() {},
    updateScene() {
        const scene = this._scene;
        if (scene && scene.isStarted()) scene.update();
    }
};
window.Input = {
    _currentState: {},
    isPressed(name) {
        const key = String(name || "").toLowerCase();
        if ((key === "u" || key === "leftclick") && TouchInput.isPressed()) return true;
        return !!window.keyboard[key];
    },
    isTriggered(name) {
        const key = String(name || "").toLowerCase();
        if ((key === "u" || key === "leftclick") && TouchInput.isTriggered()) return true;
        return !!window.keyboard[key];
    }
};
window.TouchInput = {
    _triggered: false,
    _pressed: false,
    x: 0,
    y: 0,
    isTriggered() { return this._triggered; },
    isPressed() { return this._pressed; },
    isCancelled() { return !!this._cancelled; }
};
window.$gameMessage = { isBusy() { return !!window.__busy; } };
window.$gameMap = null;
window.$gamePlayer = null;
window.$gameTemp = null;
window.DataManager = { isDatabaseLoaded() { return true; } };
window.$dataItems = { 7: { id: 7 }, 8: { id: 8 } };
window.$gameParty = { numItems(item) { return item && item.id === 7 ? 2 : 0; } };
const SLOT_IDS = [1791359613814, 1791359681931, 1791359696384, 1791359744603, 1791359779300];
const scene = new Scene_Map();
scene.children = SLOT_IDS.map(function(id) {
    return { _elId: id, visible: true, children: [] };
});
SceneManager._scene = scene;
</script>
<script src="/js/plugins/mathTouch.js"></script>
<script src="/js/plugins/mathTouchAim.js"></script>
</body>
</html>`;

function serve() {
    return new Promise(function(resolve) {
        const server = http.createServer(function(req, res) {
            const url = req.url.split("?")[0];
            if (url === "/touch-harness.html") {
                res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
                res.end(harness);
                return;
            }
            const file = path.join(root, decodeURIComponent(url));
            if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
                res.writeHead(404);
                res.end("missing");
                return;
            }
            res.writeHead(200);
            fs.createReadStream(file).pipe(res);
        });
        server.listen(0, "127.0.0.1", function() {
            resolve(server);
        });
    });
}

async function touch(session, type, x, y, id) {
    const pointId = id || 1;
    await session.send("Input.dispatchTouchEvent", {
        type: type,
        touchPoints: type === "touchEnd" ? [] : [{ x: x, y: y, id: pointId }]
    });
}

function near(value, expected, slack) {
    return Math.abs(value - expected) <= slack;
}

async function main() {
    const server = await serve();
    const port = server.address().port;
    let browser;
    try {
        let playwright;
        try {
            playwright = require("playwright-core");
        } catch (e) {
            console.error("這個檢查要用本機的 Chrome，以及 playwright-core。");
            console.error("可以先在別的資料夾執行 npm install playwright-core，再用 NODE_PATH 指到它的 node_modules。");
            process.exit(1);
        }
        browser = await playwright.chromium.launch({
            executablePath: "/usr/bin/google-chrome",
            headless: true,
            args: ["--no-sandbox", "--disable-dev-shm-usage"]
        });
        const context = await browser.newContext({
            viewport: { width: 1280, height: 720 },
            hasTouch: true,
            isMobile: true,
            userAgent: "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
        });
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", function(err) { errors.push(String(err)); });
        await page.goto("http://127.0.0.1:" + port + "/touch-harness.html");
        const session = await context.newCDPSession(page);
        await page.evaluate(function() { SceneManager.updateScene(); });
        check("測試頁沒有腳本錯誤", errors.length === 0, errors.join(" | "));

        const shown = await page.evaluate(function() { return window.MATH_touchDebug(); });
        check("右邊正好五顆", shown.shown.length === 5 && shown.buttons.length === 5, JSON.stringify(shown.shown));
        check("五顆是血包、攻擊、三個技能", shown.shown.join(",") === "item,attack,skill1,skill2,skill3", shown.shown.join(","));
        const minX = Math.min.apply(null, shown.buttons.map(function(b) { return b.x; }));
        check("五顆都在右半邊", minX >= 900, "minX=" + minX);
        const attack = shown.buttons.filter(function(b) { return b.id === "attack"; })[0];
        const skills = shown.buttons.filter(function(b) { return b.id.indexOf("skill") === 0; });
        check("攻擊鍵比技能鍵大", attack.w > skills[0].w, attack.w + " vs " + skills[0].w);
        const lowest = Math.max.apply(null, shown.buttons.map(function(b) { return b.y + b.h; }));
        const highest = Math.min.apply(null, shown.buttons.map(function(b) { return b.y; }));
        check("五顆都再往下，而且還在 720 裡面", highest >= 400 && lowest <= 700, "y " + highest + ".." + lowest);
        const look = await page.evaluate(function() {
            const attackEl = document.querySelector("[data-math-button='attack']");
            const style = window.getComputedStyle(attackEl);
            return { bg: attackEl.style.background, color: style.color, border: attackEl.style.borderTopColor || style.borderColor };
        });
        check("攻擊圓和文字都比較透", look.bg.indexOf("0.28") >= 0 && look.color.indexOf("0.5") >= 0, JSON.stringify(look));

        await page.evaluate(function() {
            TouchInput._cancelled = true;
            window.__menuCalled = Scene_Map.prototype.isMenuCalled.call(SceneManager._scene);
            TouchInput._cancelled = false;
        });
        const menuBlocked = await page.evaluate(function() { return window.__menuCalled; });
        check("第二指的取消不會打開系統選單", menuBlocked === false);

        const before = await page.evaluate(function() { return window.__timeouts; });
        await touch(session, "touchStart", 200, 400);
        const stick = await page.evaluate(function() { return window.MATH_touchDebug().stick; });
        check("搖桿出現在手指附近", stick.visible && near(stick.x, 200, 2) && near(stick.y, 400, 2), JSON.stringify(stick));
        check("搖桿不是舊的左下角固定點", !(near(stick.x, 24, 8) && near(stick.y, 376, 8)), JSON.stringify(stick));
        await session.send("Input.dispatchTouchEvent", {
            type: "touchMove",
            touchPoints: [{ x: 200, y: 300, id: 1 }]
        });
        const moved = await page.evaluate(function() { return window.MATH_touchDebug().heldDirs; });
        check("手指上移會往上走", moved.up === true && moved.down === false, JSON.stringify(moved));
        await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        const hidden = await page.evaluate(function() { return window.MATH_touchDebug(); });
        check("放開手指搖桿收起", hidden.stick.visible === false, JSON.stringify(hidden.stick));
        check("收起後不再往上走", hidden.heldDirs.up === false, JSON.stringify(hidden.heldDirs));
        const after = await page.evaluate(function() { return window.__timeouts; });
        check("按下搖桿沒有另開計時器", after === before, before + " -> " + after);

        await session.send("Input.dispatchTouchEvent", {
            type: "touchStart",
            touchPoints: [{ x: 8, y: 8, id: 1 }]
        });
        const clamped = await page.evaluate(function() { return window.MATH_touchDebug().stick; });
        check("貼邊時搖桿仍留在畫面裡", clamped.visible && clamped.x >= 70 && clamped.y >= 70, JSON.stringify(clamped));
        await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

        await session.send("Input.dispatchTouchEvent", {
            type: "touchStart",
            touchPoints: [{ x: 760, y: 180, id: 1 }]
        });
        const noStick = await page.evaluate(function() {
            return {
                stick: window.MATH_touchDebug().stick,
                attack: Input.isTriggered("u")
            };
        });
        check("右半邊空位不會叫出搖桿", noStick.stick.visible === false, JSON.stringify(noStick.stick));
        check("右半邊空位不會當成普通攻擊", noStick.attack === false, JSON.stringify(noStick));
        await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

        await page.evaluate(function() {
            TouchInput._triggered = true;
            TouchInput._pressed = true;
        });
        const stripped = await page.evaluate(function() { return Input.isTriggered("u"); });
        check("一般觸控不會再冒充攻擊", stripped === false);

        const attackCenter = { x: attack.x + attack.w / 2, y: attack.y + attack.h / 2 };
        const timeoutsBeforeAttack = await page.evaluate(function() { return window.__timeouts; });
        await session.send("Input.dispatchTouchEvent", {
            type: "touchStart",
            touchPoints: [{ x: attackCenter.x, y: attackCenter.y, id: 2 }]
        });
        const attackDown = await page.evaluate(function() {
            return {
                triggered: Input.isTriggered("u"),
                pressed: Input.isPressed("u"),
                edges: window.MATH_touchDebug().edges,
                ended: false
            };
        });
        check("按下攻擊鍵當下就觸發 U", attackDown.triggered === true && attackDown.edges.indexOf("u") >= 0, JSON.stringify(attackDown));
        check("攻擊不等手指放開", attackDown.ended === false && attackDown.triggered === true);
        const timeoutsAfterAttack = await page.evaluate(function() { return window.__timeouts; });
        check("攻擊鍵沒有延遲計時器", timeoutsAfterAttack === timeoutsBeforeAttack);
        await page.evaluate(function() { SceneManager.updateScene(); });
        const attackFrame = await page.evaluate(function() { return Input.isTriggered("u"); });
        check("攻擊只觸發一次，下一幀不再連發", attackFrame === false);
        await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

        for (const id of ["skill1", "skill2", "skill3", "item"]) {
            const spec = shown.buttons.filter(function(b) { return b.id === id; })[0];
            const key = spec.key;
            await session.send("Input.dispatchTouchEvent", {
                type: "touchStart",
                touchPoints: [{ x: spec.x + spec.w / 2, y: spec.y + spec.h / 2, id: 3 }]
            });
            const down = await page.evaluate(function(expectKey) {
                return {
                    triggered: Input.isTriggered(expectKey),
                    edges: window.MATH_touchDebug().edges
                };
            }, key);
            check(id + " 按下立刻觸發 " + key, down.triggered === true && down.edges.indexOf(key) >= 0, JSON.stringify(down));
            await page.evaluate(function() { SceneManager.updateScene(); });
            await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        }

        const hiddenSlots = await page.evaluate(function() {
            return SceneManager._scene.children.map(function(node) {
                return { id: node._elId, visible: node.visible };
            });
        });
        check("原本左右兩側的快捷欄先藏起來", hiddenSlots.length === 5 && hiddenSlots.every(function(node) { return node.visible === false; }), JSON.stringify(hiddenSlots));

        await page.evaluate(function() {
            window.MATH_touchForce = false;
            window.keyboard.u = true;
            SceneManager.updateScene();
        });
        const desktop = await page.evaluate(function() {
            return {
                shown: window.MATH_touchDebug().shown,
                attack: Input.isTriggered("u"),
                slots: SceneManager._scene.children.map(function(node) { return node.visible; })
            };
        });
        check("滑鼠模式不顯示觸控鍵", desktop.shown.length === 0, JSON.stringify(desktop.shown));
        check("鍵盤 U 仍然攻擊", desktop.attack === true, JSON.stringify(desktop));
        check("滑鼠模式恢復原本快捷欄", desktop.slots.every(function(v) { return v === true; }), JSON.stringify(desktop.slots));

        const arrows = await page.evaluate(function() {
            Input._currentState.up = true;
            SceneManager.updateInputData();
            return Input._currentState.up === true;
        });
        check("沒按搖桿時不清掉方向鍵", arrows === true);
    } finally {
        if (browser) await browser.close();
        await new Promise(function(resolve) { server.close(resolve); });
    }
    if (failed) {
        console.error("touch checks failed:", failed);
        process.exit(1);
    }
    console.log("touch checks passed");
}

main().catch(function(err) {
    console.error(err);
    process.exit(1);
});
