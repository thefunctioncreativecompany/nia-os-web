// A first look at every main screen (for choosing the review pack's shots). Run from video/.
import fs from "node:fs";
import path from "node:path";
import { start, wait, OUT } from "./rec.mjs";

const c = await start();
const dir = path.join(OUT, ".recon");
fs.mkdirSync(dir, { recursive: true });
const pages = ["/home", "/projects", "/projects/portfolios", "/projects/collections", "/templates", "/explore", "/explore/creators", "/explore/all", "/explore/all/timeline", "/settings/profile", "/plans", "/home/activity"];
for (const p of pages) {
  await c.go(p, 2500);
  await c.page.screenshot({ path: path.join(dir, p.replaceAll("/", "_") + ".jpg"), type: "jpeg", quality: 60 });
  console.log(p);
}
// Projects and their ids.
await c.go("/projects", 2000);
const projects = await c.page.$$eval("main a[href^='/projects/']", (as) => [...new Set(as.map((a) => a.getAttribute("href") + " | " + a.textContent.trim().slice(0, 60)))]);
console.log(projects.join("\n"));
const id = projects.find((p) => p.includes("Behind the Lens"))?.split(" | ")[0];
if (id) {
  await c.go(id, 3000);
  await c.page.screenshot({ path: path.join(dir, "project.jpg"), type: "jpeg", quality: 60 });
  const tabs = await c.page.$$eval("main [role=tab], main nav a, main button", (b) => b.map((x) => x.textContent.trim()).filter(Boolean).slice(0, 60));
  console.log("PROJECT", id, JSON.stringify(tabs));
  await c.go(id + "/crew", 3000);
  await c.page.screenshot({ path: path.join(dir, "crew.jpg"), type: "jpeg", quality: 60 });
}
await c.go("/templates", 2000);
const tpl = await c.page.$$eval("main a[href^='/templates/'], main button", (as) => as.map((a) => (a.getAttribute("href") || "") + " " + a.textContent.trim().slice(0, 50)).slice(0, 80));
console.log(tpl.join("\n"));
await c.close();
