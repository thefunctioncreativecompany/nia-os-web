// The review pack's screenshots (2880 × 1620 PNG). Run from video/scripts/pack: node shots.mjs
// Looks only: dialogs are opened and closed, nothing is sent or saved.
import fs from "node:fs";
import { start, wait } from "./rec.mjs";

const P = "/projects/96b9ce83-7974-446a-bae8-8eafb37ec37f";
// Flow: the photo project for References, Final assets, the gallery link and Gear (flow-data.mjs).
const F = "/projects/1f025de5-4b8e-4649-b14c-d172efc5cc6b";
const GALLERY = fs.readFileSync(new URL("./.flow-gallery", import.meta.url), "utf8").trim();
const c = await start();
const { page } = c;
const $ = (sel) => page.waitForSelector(sel, { visible: true, timeout: 15000 });
const off = () => page.mouse.move(-20, -20);
const failed = [];
// ONLY=name,name retakes just those (e.g. ONLY="final assets,share tray" node shots.mjs).
const only = process.env.ONLY ? process.env.ONLY.split(",") : null;
const step = async (name, fn) => {
  if (only && !only.includes(name)) return;
  try { await off(); await fn(); } catch (e) { failed.push(name); console.log("FAILED", name, e.message); }
  await page.keyboard.press("Escape").catch(() => {});
};

await step("home", async () => { await c.go("/home", 3000); await c.shot("01-home"); });
await step("projects", async () => { await c.go("/projects", 2500); await c.shot("02-projects"); });
await step("project", async () => { await c.go(P, 3000); await off(); await c.shot("03-project"); });
await step("project crew tab", async () => { await c.go(P + "?tab=crew", 3000); await page.evaluate(() => scrollTo(0, 420)); await c.shot("04-project-crew-tab"); });
await step("comments", async () => { await c.go(P + "?tab=comments", 3000); await page.evaluate(() => scrollTo(0, 420)); await c.shot("05-project-comments"); });
await step("cast and crew", async () => { await c.go(P + "/crew", 3000); await c.shot("06-cast-and-crew"); });
await step("cast and crew grid", async () => { await (await $('main button[aria-label="Grid"]')).click(); await wait(1200); await off(); await c.shot("07-cast-and-crew-grid"); await (await $('main button[aria-label="List"]')).click(); });
await step("share", async () => {
  await c.go(P, 3000);
  await (await c.byText("main button", "Share", { exact: true })).click();
  await wait(1200);
  await off();
  await c.shot("08-share");
});
await step("call sheet", async () => { await c.go("/templates/D01?doc=0228534b-2550-49c1-ad13-445ce4dc3407", 3500); await c.shot("09-call-sheet"); });
await step("templates", async () => { await c.go("/templates", 3000); await c.shot("10-templates-workflows"); });
await step("workflow dialog", async () => {
  await (await c.byText("main button", "Photographers")).click();
  await wait(1200);
  await (await $('main button[aria-label^="Editorial shoot"]')).click();
  await wait(1200);
  await off();
  await c.shot("11-workflow-start");
});
await step("template preview", async () => { await c.go("/templates?preview=D24", 4500); await off(); await c.shot("12-template-preview", 2500); });
await step("template tutorial", async () => { await c.go("/templates/G14", 3500); await off(); await c.shot("13-template-tutorial", 2500); });
await step("search", async () => {
  await c.go("/home", 2500);
  await (await $('[aria-label="Search Nia"]')).click();
  await wait(800);
  await page.keyboard.type("call sheet", { delay: 40 });
  await wait(2000);
  await off();
  await c.shot("14-search");
});
await step("explore", async () => { await c.go("/explore", 3500); await c.shot("15-explore"); });
await step("explore title", async () => { await c.go("/explore/title/barbie", 4000); await c.shot("16-explore-title"); });
await step("explore title cast", async () => {
  const cast = await c.byText("main h2, main h3", "Cast & Crew").catch(() => null);
  await page.evaluate((e) => (e ? e.scrollIntoView({ block: "start" }) : scrollTo(0, 1250)), cast);
  await page.evaluate(() => scrollBy(0, -120));
  await c.shot("17-explore-title-cast-press", 1500);
});
await step("creators", async () => { await c.go("/explore/creators", 3500); await page.evaluate(() => scrollTo(0, 330)); await c.shot("18-explore-creators", 1500); });
await step("canvas", async () => { await c.go("/explore/all", 5000); await c.shot("19-explore-canvas", 1500); });
await step("timeline", async () => { await c.go("/explore/all/timeline", 5000); await (await c.byText("button", "Century", { exact: true })).click(); await wait(2500); await off(); await c.shot("20-explore-timeline"); });
await step("portfolio editor", async () => { await c.go("/projects/portfolios/8b98fa7e-41f8-4bf8-be3a-34376ca560c4", 3000); await c.shot("21-portfolio-editor"); const look = await c.byText("[role=tab]", "Look"); await look.click(); await page.waitForSelector('[aria-label="The cover on Large screen"]', { visible: true }); await page.evaluate(() => document.querySelector('[aria-label="The cover on Large screen"]').scrollIntoView({ block: "center" })); await c.shot("21b-portfolio-cover-framing", 1500); });
await step("portfolio page", async () => { await c.go("/p/portfolio-bkh6", 4000); await c.shot("22-portfolio-page"); await page.evaluate(() => scrollTo(0, 900)); await c.shot("23-portfolio-page-work", 1500); });

// Added 2026-12-15: reference folders, Final assets (folders, selecting, the gallery link), Gear, the share tray.
const down = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (e) scrollTo(0, e.getBoundingClientRect().top + scrollY - 90); }, sel);
await step("references folders", async () => { await c.go(F + "?tab=references", 3500); await down("section#references h2"); await c.shot("27-references-folders", 2000); });
await step("final assets", async () => { await c.go(F + "?tab=finals", 3500); await down("section#final-assets h2"); await c.shot("28-final-assets", 2000); });
await step("final assets selected", async () => {
  if (only) { await c.go(F + "?tab=finals", 3500); await down("section#final-assets h2"); await wait(1500); }
  const tiles = await page.$$('ul[aria-label="Final assets"] li > button[data-open]');
  await page.keyboard.down("Meta");
  for (const t of tiles.slice(0, 3)) { await t.click(); await wait(250); }
  await page.keyboard.up("Meta");
  await off();
  await c.shot("29-final-assets-selected", 1200);
  await page.keyboard.press("Escape");
});
await step("gallery link", async () => { await c.go("/gallery/" + GALLERY, 4000); await c.shot("30-gallery-link", 2000); });
await step("gear", async () => { await c.go(F + "?tab=gear", 3500); await page.evaluate(() => scrollTo(0, 560)); await c.shot("31-gear", 1500); });
await step("share tray", async () => {
  await c.go(F, 3000);
  await (await c.byText("main button", "Share", { exact: true })).click();
  await wait(900);
  const copy = await page.$('[role="group"] button[aria-label="Copy link"]');
  if (copy) await copy.hover();
  await c.shot("32-share-tray", 900);
});

// Dark mode: the device says dark and Nia follows it.
await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "dark" }, { name: "prefers-reduced-motion", value: "no-preference" }]);
await step("home dark", async () => { await c.go("/home", 3000); await c.shot("24-home-dark"); });
await step("project dark", async () => { await c.go(P, 3000); await c.shot("25-project-dark"); });
await step("templates dark", async () => { await c.go("/templates", 3000); await c.shot("26-templates-dark"); });

console.log(failed.length ? "FAILED: " + failed.join(", ") : "all shots taken");
await c.close();
