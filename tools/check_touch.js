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
const gameCss = fs.readFileSync(path.join(root, "css/game.css"), "utf8");
check("攻擊鍵不再等半秒計時", !/touchBlockUntil|setTimeout|setInterval/.test(touchSrc));
check("搖桿沒有釘死在 24,376", !/STICK\s*=\s*\{\s*x:\s*24/.test(touchSrc));
check("觸控移動監聽會擋預設動作", /listen\(window, "touchmove", onTouchMove, true, false\)/.test(touchSrc));
check("文字輸入不會被頁面鎖吃掉", /allowsBrowserGesture/.test(touchSrc) && /math-text-entry/.test(touchSrc));
check("頁面本身不跟著捲", /overflow:\s*hidden/.test(gameCss) && /overscroll-behavior:\s*none/.test(gameCss));
check("畫布不接受瀏覽器拖曳手勢", /#gameCanvas[\s\S]*touch-action:\s*none/.test(gameCss));

const harness = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<title>touch harness</title>
<link rel="stylesheet" href="/css/game.css">
</head>
<body style="margin:0;background:#000">
<canvas id="gameCanvas" width="1280" height="720" style="position:absolute;left:0;top:0;width:1280px;height:720px"></canvas>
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
            if (url === "/scroll-control.html") {
                res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
                res.end("<!DOCTYPE html><html><head><meta charset=\"utf-8\"></head><body style=\"margin:0;height:3200px;background:#222\"></body></html>");
                return;
            }
            if (url === "/zoom-open.html" || url === "/zoom-locked.html") {
                const lock = url === "/zoom-locked.html";
                res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
                res.end("<!DOCTYPE html><html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1, maximum-scale=5, user-scalable=yes\"></head><body style=\"margin:0;height:1800px;background:#333\">" +
                    (lock ? "<canvas id=\"gameCanvas\" width=\"390\" height=\"844\" style=\"position:absolute;left:0;top:0;width:390px;height:844px\"></canvas><script>window.SceneManager={_scene:null,updateInputData:function(){},updateScene:function(){}};function Scene_Map(){}Scene_Map.prototype.isMenuCalled=function(){return false};Scene_Map.prototype.update=function(){};Scene_Map.prototype.stop=function(){};window.Scene_Map=Scene_Map;</script><script src=\"/js/plugins/mathTouch.js\"></script>" : "") +
                    "</body></html>");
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

async function dragSteps(session, x1, y1, x2, y2, id) {
    const pointId = id || 1;
    await session.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: x1, y: y1, id: pointId }]
    });
    const steps = 6;
    for (let i = 1; i <= steps; i++) {
        await session.send("Input.dispatchTouchEvent", {
            type: "touchMove",
            touchPoints: [{
                x: x1 + (x2 - x1) * i / steps,
                y: y1 + (y2 - y1) * i / steps,
                id: pointId
            }]
        });
    }
}

function frames(page) {
    return page.evaluate(function() {
        return new Promise(function(resolve) {
            requestAnimationFrame(function() {
                requestAnimationFrame(resolve);
            });
        });
    });
}

async function pinchScale(context, page) {
    const session = await context.newCDPSession(page);
    const before = await page.evaluate(function() { return window.visualViewport.scale; });
    await session.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: 80, y: 400, id: 1 }, { x: 220, y: 430, id: 2 }]
    });
    for (let i = 1; i <= 6; i++) {
        await session.send("Input.dispatchTouchEvent", {
            type: "touchMove",
            touchPoints: [
                { x: 80 - i * 14, y: 400, id: 1 },
                { x: 220 + i * 14, y: 430, id: 2 }
            ]
        });
    }
    await frames(page);
    const after = await page.evaluate(function() { return window.visualViewport.scale; });
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    return { before: before, after: after };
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
        await session.send("Input.dispatchTouchEvent", {
            type: "touchMove",
            touchPoints: [{ x: attackCenter.x + 16, y: attackCenter.y + 22, id: 2 }]
        });
        const attackHeld = await page.evaluate(function() { return Input.isPressed("u"); });
        check("按住攻擊並拖動時 U 仍按著", attackHeld === true);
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

        const fitted = await page.evaluate(function() {
            const canvas = document.querySelector("canvas");
            const rect = canvas.getBoundingClientRect();
            return {
                h: document.documentElement.clientHeight,
                top: rect.top,
                left: rect.left,
                width: rect.width,
                height: rect.height
            };
        });
        check("頁面鎖住後畫布仍停在視窗裡", fitted.h >= 700 && Math.abs(fitted.top) < 2 && Math.abs(fitted.left) < 2 && fitted.width >= 1200, JSON.stringify(fitted));

        const phone = await browser.newContext({
            viewport: { width: 390, height: 844 },
            hasTouch: true,
            isMobile: true,
            userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
        });
        const openPage = await phone.newPage();
        await openPage.goto("http://127.0.0.1:" + port + "/scroll-control.html");
        const openSession = await phone.newCDPSession(openPage);
        await dragSteps(openSession, 180, 620, 180, 280, 1);
        await frames(openPage);
        const openScroll = await openPage.evaluate(function() { return window.scrollY; });
        await openSession.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        check("手機上沒上鎖的頁面拖一下會捲動", openScroll > 20, "scrollY=" + openScroll);

        const phoneGame = await phone.newPage();
        const phoneErrors = [];
        phoneGame.on("pageerror", function(err) { phoneErrors.push(String(err)); });
        await phoneGame.goto("http://127.0.0.1:" + port + "/touch-harness.html");
        await phoneGame.evaluate(function() { SceneManager.updateScene(); });
        const phoneSession = await phone.newCDPSession(phoneGame);
        await dragSteps(phoneSession, 180, 620, 180, 280, 1);
        await frames(phoneGame);
        const phoneLocked = await phoneGame.evaluate(function() { return window.scrollY; });
        await phoneSession.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        check("手機上鎖住的遊戲頁拖動不會捲", phoneLocked === 0, "scrollY=" + phoneLocked);
        check("手機測試頁沒有腳本錯誤", phoneErrors.length === 0, phoneErrors.join(" | "));

        await phoneGame.evaluate(function() {
            document.documentElement.style.position = "static";
            document.documentElement.style.overflow = "visible";
            document.documentElement.style.height = "auto";
            document.body.style.position = "static";
            document.body.style.overflow = "visible";
            document.body.style.height = "2400px";
            document.body.style.touchAction = "auto";
            window.scrollTo(0, 0);
            window.__phoneMovePrevented = null;
            document.addEventListener("touchmove", function(event) {
                window.__phoneMovePrevented = event.defaultPrevented;
            }, { passive: false });
        });
        await dragSteps(phoneSession, 180, 620, 180, 280, 2);
        await frames(phoneGame);
        const phoneJs = await phoneGame.evaluate(function() {
            return { scrollY: window.scrollY, prevented: window.__phoneMovePrevented };
        });
        await phoneSession.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await phoneGame.evaluate(function() {
            window.scrollTo(0, 0);
            window.__phoneMovePrevented = null;
        });
        await dragSteps(phoneSession, 180, 820, 180, 480, 3);
        await frames(phoneGame);
        const phoneGap = await phoneGame.evaluate(function() {
            return { scrollY: window.scrollY, prevented: window.__phoneMovePrevented };
        });
        await phoneSession.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

        const zoomOpen = await phone.newPage();
        await zoomOpen.goto("http://127.0.0.1:" + port + "/zoom-open.html");
        const openPinch = await pinchScale(phone, zoomOpen);
        const zoomLocked = await phone.newPage();
        const zoomErrors = [];
        zoomLocked.on("pageerror", function(err) { zoomErrors.push(String(err)); });
        await zoomLocked.goto("http://127.0.0.1:" + port + "/zoom-locked.html");
        const lockedPinch = await pinchScale(phone, zoomLocked);
        await phone.close();
        check("兩指可以放大沒上鎖的頁", openPinch.after > openPinch.before + 0.4, JSON.stringify(openPinch));
        check("遊戲頁兩指不會放大", Math.abs(lockedPinch.after - lockedPinch.before) < 0.05, JSON.stringify(lockedPinch));
        check("放大測試頁沒有腳本錯誤", zoomErrors.length === 0, zoomErrors.join(" | "));
        check("只靠觸控攔截時手機拖動畫布也不捲頁", phoneJs.scrollY === 0 && phoneJs.prevented === true, JSON.stringify(phoneJs));
        check("只靠觸控攔截時拖畫面外的黑邊也不捲頁", phoneGap.scrollY === 0 && phoneGap.prevented === true, JSON.stringify(phoneGap));

        await page.evaluate(function() {
            window.__gesture = { start: null, move: null };
            document.addEventListener("touchstart", function(event) {
                window.__gesture.start = {
                    prevented: event.defaultPrevented,
                    tag: event.target && event.target.tagName
                };
            });
            document.addEventListener("touchmove", function(event) {
                window.__gesture.move = { prevented: event.defaultPrevented };
            }, { passive: false });
            document.documentElement.style.position = "static";
            document.documentElement.style.overflow = "visible";
            document.documentElement.style.height = "auto";
            document.body.style.position = "static";
            document.body.style.overflow = "visible";
            document.body.style.height = "3200px";
            document.body.style.touchAction = "auto";
            window.scrollTo(0, 40);
        });

        async function dragAndRead(x1, y1, x2, y2, id) {
            await page.evaluate(function() {
                window.__gesture.start = null;
                window.__gesture.move = null;
            });
            const before = await page.evaluate(function() { return window.scrollY; });
            await dragSteps(session, x1, y1, x2, y2, id);
            await frames(page);
            const after = await page.evaluate(function() {
                return {
                    scrollY: window.scrollY,
                    beforeHeld: null,
                    start: window.__gesture.start,
                    move: window.__gesture.move,
                    debug: window.MATH_touchDebug()
                };
            });
            after.before = before;
            await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
            return after;
        }

        const rightDrag = await dragAndRead(760, 180, 760, 460, 4);
        check("右邊空白拖動不會捲動頁面", Math.abs(rightDrag.scrollY - rightDrag.before) < 2, JSON.stringify({ before: rightDrag.before, after: rightDrag.scrollY }));
        check("右邊空白的拖動已擋下瀏覽器預設動作", rightDrag.move && rightDrag.move.prevented === true, JSON.stringify(rightDrag.move));
        check("右邊空白拖動仍送到頁面（選單鈕收得到）", rightDrag.start && rightDrag.start.tag === "CANVAS", JSON.stringify(rightDrag.start));
        check("右邊空白拖動不會叫出搖桿或攻擊", rightDrag.debug.stick.visible === false && rightDrag.debug.heldKeys.indexOf("u") < 0, JSON.stringify(rightDrag.debug));

        const canvasDrag = await dragAndRead(220, 360, 300, 480, 5);
        check("畫布上拖動不會捲動頁面", Math.abs(canvasDrag.scrollY - canvasDrag.before) < 2, JSON.stringify({ before: canvasDrag.before, after: canvasDrag.scrollY }));
        check("畫布上的拖動已擋下瀏覽器預設動作", canvasDrag.move && canvasDrag.move.prevented === true, JSON.stringify(canvasDrag.move));
        check("畫布左半拖動搖桿仍會出現", canvasDrag.debug.stick.visible === true, JSON.stringify(canvasDrag.debug.stick));

        await page.evaluate(function() {
            TouchInput._cancelled = true;
            window.__menuCalled = Scene_Map.prototype.isMenuCalled.call(SceneManager._scene);
            TouchInput._cancelled = false;
            window.__gesture.start = null;
        });
        await session.send("Input.dispatchTouchEvent", {
            type: "touchStart",
            touchPoints: [{ x: 180, y: 420, id: 6 }]
        });
        const secondFingerBlocked = await page.evaluate(function() { return window.__gesture.start; });
        await session.send("Input.dispatchTouchEvent", {
            type: "touchStart",
            touchPoints: [{ x: 1240, y: 16, id: 7 }]
        });
        const menuCorner = await page.evaluate(function(firstStopped) {
            return {
                firstStopped: firstStopped,
                second: window.__gesture.start,
                menu: window.__menuCalled,
                debug: window.MATH_touchDebug()
            };
        }, secondFingerBlocked);
        await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        check("搖桿那一指不會把事件送出去", menuCorner.firstStopped === null, JSON.stringify(menuCorner.firstStopped));
        check("右上角第二指仍送到頁面", menuCorner.second && menuCorner.second.tag === "CANVAS" && menuCorner.second.prevented === true, JSON.stringify(menuCorner.second));
        check("第二指的取消仍不會打開系統選單", menuCorner.menu === false);
        check("右上角不是第六顆攻擊鍵", menuCorner.debug.heldKeys.indexOf("u") < 0, JSON.stringify(menuCorner.debug.heldKeys));

        await page.evaluate(function() {
            window.__busy = true;
            SceneManager.updateScene();
            window.__gesture.start = null;
        });
        await touch(session, "touchStart", 640, 360, 8);
        const quizTap = await page.evaluate(function() {
            return {
                start: window.__gesture.start,
                shown: window.MATH_touchDebug().shown
            };
        });
        await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        check("答題時點畫面仍送到遊戲", quizTap.start && quizTap.start.prevented === true, JSON.stringify(quizTap.start));
        check("答題時先把五顆鍵收起來", quizTap.shown.length === 0, JSON.stringify(quizTap.shown));
        await page.evaluate(function() {
            window.__busy = false;
            SceneManager.updateScene();
        });

        const typing = await page.evaluate(function() {
            const input = document.createElement("input");
            input.id = "quiz-answer";
            input.type = "text";
            input.style.cssText = "position:fixed;left:40px;top:24px;width:180px;height:36px;z-index:80;font-size:16px;";
            document.body.appendChild(input);
            const panel = document.createElement("div");
            panel.id = "quiz-scroll";
            panel.style.cssText = "position:fixed;left:400px;top:70px;width:260px;height:120px;overflow:auto;z-index:80;background:#123;color:#fff;touch-action:pan-y;";
            const inner = document.createElement("div");
            inner.style.height = "900px";
            inner.textContent = "題目可以滑";
            panel.appendChild(inner);
            document.body.appendChild(panel);
            window.__gesture.start = null;
            window.__gesture.move = null;
            return true;
        });
        check("測試用的輸入框已放上", typing === true);
        await page.evaluate(function() { window.__gesture.start = null; });
        await touch(session, "touchStart", 80, 40, 9);
        const touchedInput = await page.evaluate(function() {
            return {
                start: window.__gesture.start,
                stick: window.MATH_touchDebug().stick.visible
            };
        });
        await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await page.locator("#quiz-answer").focus();
        const typed = await page.evaluate(function() {
            return {
                active: document.activeElement && document.activeElement.id,
                locked: document.documentElement.classList.contains("math-text-entry")
            };
        });
        await page.keyboard.type("5a");
        const typedValue = await page.evaluate(function() {
            return document.getElementById("quiz-answer").value;
        });
        check("點輸入框不會被頁面鎖吃掉", touchedInput.start && touchedInput.start.prevented === false && touchedInput.stick === false, JSON.stringify(touchedInput));
        check("輸入框可以打字", typed.active === "quiz-answer" && typed.locked === true && typedValue === "5a", JSON.stringify({ typed: typed, value: typedValue }));
        await page.evaluate(function() {
            document.getElementById("quiz-answer").blur();
            window.__gesture.move = null;
        });
        const unlocked = await page.evaluate(function() {
            return document.documentElement.classList.contains("math-text-entry");
        });
        check("離開輸入框後頁面鎖回來", unlocked === false);

        await page.evaluate(function() { window.__gesture.move = null; window.__gesture.start = null; });
        await dragSteps(session, 480, 160, 480, 90, 10);
        await frames(page);
        const quizScroll = await page.evaluate(function() {
            const panel = document.getElementById("quiz-scroll");
            return {
                scrollTop: panel.scrollTop,
                move: window.__gesture.move,
                stick: window.MATH_touchDebug().stick.visible
            };
        });
        await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        check("可捲的題目區塊沒被頁面鎖吃掉", quizScroll.move && quizScroll.move.prevented === false && quizScroll.stick === false, JSON.stringify(quizScroll));
        check("可捲的題目區塊拖一下會滑動", quizScroll.scrollTop > 0, "scrollTop=" + quizScroll.scrollTop);

        await page.evaluate(function() {
            const input = document.getElementById("quiz-answer");
            const panel = document.getElementById("quiz-scroll");
            if (input) input.remove();
            if (panel) panel.remove();
            document.documentElement.style.position = "";
            document.documentElement.style.overflow = "";
            document.documentElement.style.height = "";
            document.body.style.position = "";
            document.body.style.overflow = "";
            document.body.style.height = "";
            document.body.style.touchAction = "";
            window.scrollTo(0, 0);
        });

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
