// 把 pixelfx 的少數效果烤成透明逐格圖，遊戲裡只播圖，不再每幀用 CPU 畫像素。
// 需要本機的 pixelfx 原始碼：PIXELEFX_ROOT=/path/to/pixelfx node tools/export_pixelfx_sheets.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const root = new URL("..", import.meta.url).pathname;
const lib = process.env.PIXELEFX_ROOT || "/tmp/pixelfx";
const outDir = join(root, "img/pictures/PixelFX");
const fxlib = await import(pathToFileURL(join(lib, "tools/lib/fxlib.mjs")).href);
const { loadEffect, renderFrames, spriteSheet } = fxlib;

const FIRE = ["#4a1712", "#c9281f", "#f2561d", "#ff8a2a", "#ffc23d", "#ffe26b", "#ffffff"];
const ICE = ["#151a3d", "#212f6b", "#2c58aa", "#3a8bd8", "#62c8f4", "#a6ecff", "#ffffff"];
const ARCANE = ["#140a26", "#2b1252", "#481c88", "#6b2cc0", "#9a48ec", "#c684ff", "#ffffff"];

const jobs = [
    { key: "daggerFly", id: "fire/fireball", file: "dagger-fly", scale: 2, loop: true },
    { key: "spark", id: "impacts/hit-spark", file: "spark", scale: 2, loop: false },
    { key: "discFly", id: "projectiles/energy-disc", file: "disc-fly", scale: 2, loop: true, options: { palette: FIRE } },
    { key: "fireRing", id: "fire/fire-ring", file: "fire-ring", scale: 1, loop: false, seconds: 1.6, options: { reach: 78 } },
    { key: "iceFly", id: "ice/ice-lance", file: "ice-fly", scale: 2, loop: true },
    { key: "snow", id: "ice/snowflake-burst", file: "snow", scale: 2, loop: false, seconds: 1.15 },
    { key: "iceSpark", id: "impacts/hit-spark", file: "ice-spark", scale: 2, loop: false, options: { palette: ICE } },
    { key: "blinkOut", id: "arcane/blink-out", file: "blink-out", scale: 2, loop: false },
    { key: "blinkIn", id: "arcane/blink-in", file: "blink-in", scale: 2, loop: false },
    { key: "arcaneSpark", id: "impacts/hit-spark", file: "arcane-spark", scale: 2, loop: false, options: { palette: ARCANE } }
];

mkdirSync(outDir, { recursive: true });
const manifest = { library: "pixelfx", version: "0.3.1", license: "MIT", sheets: {} };

for (const job of jobs) {
    const fx = await loadEffect(job.id, join(lib, "src/fx"));
    let rendered = renderFrames(fx, {
        fps: 15,
        seed: 4,
        bg: "none",
        actor: false,
        options: job.options
    });
    if (job.seconds) {
        const keep = Math.max(1, Math.round(job.seconds * rendered.fps));
        rendered = { ...rendered, frames: rendered.frames.slice(0, keep), n: Math.min(rendered.n, keep) };
    }
    const sheet = spriteSheet(fx, rendered, job.file);
    writeFileSync(join(outDir, job.file + ".png"), sheet.png);
    const meta = sheet.json.meta;
    const info = {
        file: "PixelFX/" + job.file,
        w: meta.pixelfx.frameSize[0],
        h: meta.pixelfx.frameSize[1],
        cols: meta.pixelfx.columns,
        frames: meta.pixelfx.frames,
        fps: meta.pixelfx.fps,
        loop: !!job.loop,
        ox: meta.pixelfx.pivot[0],
        oy: meta.pixelfx.pivot[1],
        scale: job.scale,
        effect: job.id
    };
    manifest.sheets[job.key] = info;
    console.log(job.key, info.frames + "f", info.w + "x" + info.h, "cols", info.cols, "png", sheet.png.length);
}

writeFileSync(join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log("wrote", outDir);
