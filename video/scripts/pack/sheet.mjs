// Contact sheet of a clip (a frame every `step` seconds) into video/out/check/sheets: node sheet.mjs name [step]
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import puppeteer from "puppeteer-core";
import { ffmpeg, OUT } from "./rec.mjs";
const S = path.join(OUT, "..", "check", "sheets");
fs.mkdirSync(S, { recursive: true });
const browser = await puppeteer.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
for (const name of process.argv.slice(2).filter((a) => isNaN(a))) {
  const step = Number(process.argv.find((a) => !isNaN(a)) ?? 2);
  const file = path.join(OUT, "clips", name + ".mp4");
  const tmp = path.join(S, name);
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(tmp);
  ffmpeg(["-i", file, "-vf", "scale=640:360", "-r", String(1 / step), "-q:v", "5", path.join(tmp, "%03d.jpg")]);
  const imgs = fs.readdirSync(tmp).sort();
  const html = `<body style="margin:0;background:#333;display:grid;grid-template-columns:repeat(4,640px);gap:4px;font:20px sans-serif">${imgs.map((f, i) => `<div style="position:relative"><img src="file://${tmp}/${f}" width=640><span style="position:absolute;left:4px;top:4px;background:#000;color:#fff;padding:2px 6px">${(i * step).toFixed(0)}s</span></div>`).join("")}</body>`;
  fs.writeFileSync(path.join(tmp, "s.html"), html);
  const page = await browser.newPage();
  await page.setViewport({ width: 4 * 640 + 12, height: 100 });
  await page.goto("file://" + path.join(tmp, "s.html"));
  await page.screenshot({ path: path.join(S, name + ".jpg"), fullPage: true, type: "jpeg", quality: 60 });
  await page.close();
  console.log(name, imgs.length);
}
await browser.close();
