// The review pack's clips (Ika, 2026-11-14): each a real recording of the local app, 8–20 s.
// Run from video/scripts/pack: node clips.mjs [name ...]   (no names: all of them, in order)
// Test account 2 only. What it changes: fills in part of Behind the Lens's call sheet, posts one
// comment, creates the "Autumn lookbook" project from a workflow (remove it with cleanup.mjs),
// adds two projects to the test portfolio; crew status and appearance are put back afterwards.
import fs from "node:fs";
import path from "node:path";
import { start, wait, OUT } from "./rec.mjs";

const P = "/projects/96b9ce83-7974-446a-bae8-8eafb37ec37f"; // Behind the Lens
const F = "/projects/1f025de5-4b8e-4649-b14c-d172efc5cc6b"; // Flow (photos, folders, gear; flow-data.mjs)
const PORTFOLIO = "8b98fa7e-41f8-4bf8-be3a-34376ca560c4";
const STATE = path.join(OUT, ".state.json");
const state = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, "utf8")) : {};
const keep = () => fs.writeFileSync(STATE, JSON.stringify(state, null, 1));

const c = await start();
const { page } = c;
const $ = (sel, timeout = 10000) => page.waitForSelector(sel, { visible: true, timeout });
const tryClickText = async (selector, texts, opts) => {
  for (const t of texts) {
    try {
      const el = await c.byText(selector, t, opts);
      await c.click(el);
      return t;
    } catch {}
  }
  return null;
};
const urlChange = async (re, ms = 20000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (re.test(page.url())) return page.url();
    await wait(250);
  }
  throw new Error("page didn't change to " + re);
};

// Puts a document's fields back to empty before a take (an earlier take filled them in).
const resetDoc = async (url, inputs, radios) => {
  await c.go(url, 3000);
  const gotIt = await c.byText("button", "Got it", { exact: true }).catch(() => null);
  if (gotIt) { await gotIt.click(); await wait(500); }
  for (const id of inputs) {
    const el = await page.$(id);
    if (!el) continue;
    await el.click({ clickCount: 3 });
    await page.keyboard.down("Meta"); await page.keyboard.press("a"); await page.keyboard.up("Meta");
    await page.keyboard.press("Backspace");
    await wait(250);
  }
  for (const r of radios) {
    const el = await c.byText("main button[role=radio]", r, { exact: true }).catch(() => null);
    if (el && (await el.evaluate((e) => e.getAttribute("aria-checked"))) === "true") { await el.click(); await wait(400); }
  }
  await page.keyboard.press("Tab");
  await wait(2500);
};

const CLIPS = {
  // ---- Main functions ----
  async "01-home-to-project"() {
    await c.go("/home", 3000);
    await c.record();
    await c.moveTo({ x: 700, y: 300 }, 400);
    // 2026-12-15: Flow, so the new Gear and Final assets tabs have something in them.
    const card = (await page.$(`main a[href="${F}"]`)) ?? (await page.$(`main a[href="${P}"]`));
    await c.click(card, { ms: 900, after: 2600 });
    await c.click(await $("#project-tab-crew"), { after: 1200 });
    await c.click(await $("#project-tab-gear"), { after: 1500 });
    await c.click(await $("#project-tab-references"), { after: 1200 });
    await c.scroll(520, 1100);
    await wait(700);
    await c.scroll(-520, 900);
    await c.click(await $("#project-tab-finals"), { after: 1200 });
    await c.scroll(520, 1100);
    await wait(900);
    await c.scroll(-520, 900);
    await c.click(await $("#project-tab-overview"), { after: 900 });
    return c.save("01-home-to-project");
  },

  async "02-workflow-new-project"() {
    await c.go("/templates", 2500);
    await c.record();
    await c.click(await c.byText("main button", "Photographers"), { after: 1000 });
    const card = await $('main button[aria-label^="Plan a client photoshoot"]');
    await c.moveTo(card, 800);
    await wait(1500);
    await c.click(card, { ms: 300, after: 1100 });
    await c.click(await $("#workflow-project-name"), { after: 300 });
    await c.type("Autumn lookbook");
    await wait(600);
    await c.click(await c.byText("[role=dialog] button", "Create project"), { after: 300 });
    state.workflowProject = (await urlChange(/\/projects\/[0-9a-f-]{36}/)).replace(/^https?:\/\/[^/]+/, "").split("?")[0];
    keep();
    await wait(3000);
    await c.click(await $("#project-tab-documents"), { after: 2800 });
    return c.save("02-workflow-new-project");
  },

  async "03-call-sheet"() {
    await resetDoc("/templates/D01?doc=0228534b-2550-49c1-ad13-445ce4dc3407", ["#daily-shoot-info-production-company", "#daily-shoot-info-weather", "#locations-location"], ["Partly cloudy"]);
    await c.go(P + "?tab=documents", 2500);
    await c.record();
    await c.click(await $('main a[href^="/templates/D01"]'), { ms: 500, after: 2400 });
    const company = await $("#daily-shoot-info-production-company");
    await c.click(company, { after: 200 });
    await page.evaluate(() => { const e = document.querySelector("#daily-shoot-info-production-company"); e.select?.(); });
    await c.type("Studio Nine");
    await c.click(await c.byText("main button[role=radio]", "Partly cloudy", { exact: true }), { after: 500 });
    await c.click(await $("#daily-shoot-info-weather"), { after: 200 });
    await page.evaluate(() => document.querySelector("#daily-shoot-info-weather").select?.());
    await c.type("24");
    await c.click(await c.byText("main button[role=radio]", "°C", { exact: true }), { after: 700 });
    await c.click(await $("#locations-location"), { after: 200 });
    await page.evaluate(() => document.querySelector("#locations-location").select?.());
    await c.type("Showroom, 44 Stanley Ave, Johannesburg", 40);
    await wait(900);
    await c.click(await $('button[aria-label="Download PDF more actions"]'), { after: 2200 });
    await page.keyboard.press("Escape");
    return c.save("03-call-sheet", { hold: 600 });
  },

  async "04-cast-and-crew"() {
    await c.go(P + "/crew", 2500);
    await c.record();
    await c.click(await $('main button[aria-label="Grid"]'), { after: 1600 });
    await c.click(await $('main button[aria-label="List"]'), { after: 800 });
    await c.click(await c.byText("main button", "Department"), { after: 900 });
    await tryClickText("[role=menuitem], [role=menuitemradio], [role=menuitemcheckbox], [role=option]", ["Camera & lighting", "Camera"]);
    await wait(1400);
    await c.click(await c.byText("main button", "Lebo Mokoena"), { after: 1300 });
    await c.click(await $('button[aria-label^="Lebo Mokoena: "]'), { after: 800 });
    await tryClickText("[role=menuitem], [role=menuitemradio], [role=option]", ["Confirmed"]);
    await wait(1600);
    const secs = await c.save("04-cast-and-crew");
    // Put Lebo back to Pending.
    await page.click('button[aria-label^="Lebo Mokoena: "]');
    await wait(800);
    await (await c.byText("[role=menuitem], [role=menuitemradio], [role=option]", "Pending")).click().catch(() => {});
    await wait(1000);
    return secs;
  },

  async "05-share"() {
    await c.go(P, 2500);
    await c.record();
    await c.click(await c.byText("main button", "Share", { exact: true }), { after: 1200 });
    await c.click(await $("[role=dialog] input"), { after: 200 });
    await c.type("jonah@example.com");
    await wait(400);
    await c.click(await c.byText("[role=dialog] button, [role=dialog] [role=combobox]", "Can view"), { after: 800 });
    await tryClickText("[role=option], [role=menuitem], [role=menuitemradio]", ["Can edit"]);
    await wait(700);
    await c.moveTo(await c.byText("[role=dialog] button", "Invite", { exact: true }), 600);
    await wait(900);
    await c.click(await $("[role=dialog] [role=switch]"), { after: 1800 });
    // With the link on, Share opens its row of actions (2026-12-15).
    await c.click(await c.byText("[role=dialog] button", "Done", { exact: true }), { after: 900 });
    await c.click(await c.byText("main button", "Share", { exact: true }), { after: 800 });
    await c.moveTo(await $('[role="group"] button[aria-label="Copy link"]'), 600);
    await wait(900);
    await c.moveTo(await $('[role="group"] button[aria-label="Email"]'), 500);
    await wait(900);
    const secs = await c.save("05-share", { hold: 500 });
    // Link off again, nobody invited.
    await page.click('[role="group"] button[aria-label="Invite people"]');
    await wait(1200);
    await page.click("[role=dialog] [role=switch]");
    await wait(1200);
    await page.keyboard.press("Escape");
    await wait(800);
    return secs;
  },

  async "06-explore-title"() {
    await c.go("/explore", 3000);
    await c.record();
    const card = await $('main a[href="/explore/title/barbie"]');
    await c.moveTo(card, 700);
    await wait(400);
    await c.click(card, { ms: 200, after: 2600 });
    await c.scroll(650, 1500);
    await wait(900);
    await c.scroll(800, 1500);
    await wait(1000);
    await c.scroll(-1450, 1200);
    await c.click(await $('main button[aria-label^="Add Barbie to a project"]'), { after: 2400 });
    await page.keyboard.press("Escape");
    return c.save("06-explore-title", { hold: 700 });
  },

  async "07-explore-canvas-timeline"() {
    await c.go("/explore/all", 4500);
    await c.record();
    const drag = async (dx, dy, ms = 1300) => {
      await c.moveTo({ x: 720, y: 430 }, 500);
      await page.mouse.down();
      const steps = Math.round(ms / 16);
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, e = 1 - Math.pow(1 - t, 2);
        await page.mouse.move(720 + dx * e, 430 + dy * e);
        await wait(16);
      }
      await page.mouse.up();
      await wait(900);
    };
    await drag(-520, -260, 1100);
    await drag(380, -180, 1000);
    await c.click(await c.byText("button, a", "Timeline", { exact: true }), { after: 2700 });
    await c.click(await c.byText("button", "Decade", { exact: true }), { after: 1800 });
    await c.click(await c.byText("button", "Century", { exact: true }), { after: 2300 });
    return c.save("07-explore-canvas-timeline");
  },

  async "08-portfolio"() {
    await c.go(`/projects/portfolios/${PORTFOLIO}`, 3000);
    // Each take starts from the cover's default framing (an earlier take moved it).
    const look = await c.byText("[role=tab]", "Look").catch(() => null);
    if (look) {
      await look.click(); await wait(800);
      const reset = await c.byText("button", "Reset").catch(() => null);
      if (reset) { await reset.click(); await wait(800); }
      await (await c.byText("[role=tab]", "Sequence")).click(); await wait(800);
    }
    await c.record();
    for (let i = 0; i < 2; i++) {
      const add = await c.byText("button", "Add", { exact: true }).catch(() => null);
      if (add) await c.click(add, { after: 1200 });
    }
    await c.click(await c.byText("[role=tab]", "Look"), { after: 1200 });
    await tryClickText("button, [role=radio]", ["Rows"], { exact: true });
    await wait(1100);
    await tryClickText("button, [role=radio]", ["Black"], { exact: true });
    await wait(1100);
    // Framing the cover (slice 3): zoom in (at zoom 1 there's little to move), then drag the
    // large-screen view so another part of the picture is in frame.
    const zoom = await $('[role=slider][aria-label="Zoom"]').catch(() => null);
    if (zoom) {
      await c.click(zoom, { after: 300 });
      for (let i = 0; i < 16; i++) { await page.keyboard.press("ArrowRight"); await wait(90); }
      await wait(800);
    }
    const wide = await $('[aria-label="The cover on Large screen"]').catch(() => null);
    if (wide) {
      await c.moveTo(wide, 700);
      const b = await wide.boundingBox();
      await page.mouse.down();
      await c.moveTo({ x: b.x + b.width * 0.2, y: b.y + b.height * 0.75 }, 1100);
      await page.mouse.up();
      await wait(1200);
    }
    // Order inside a project (slice 3): open Order, move one piece later, Done.
    await c.click(await c.byText("[role=tab]", "Sequence"), { after: 1000 });
    const order = await c.byText("button", "Order", { exact: true }).catch(() => null);
    if (order) {
      await c.click(order, { after: 900 });
      const later = await $('button[aria-label^="Move "][aria-label$=" later"]:not([disabled])').catch(() => null);
      if (later) await c.click(later, { after: 1100 });
      await c.click(await c.byText("button", "Done", { exact: true }), { after: 800 });
    }
    await c.moveTo(await c.byText("a, button", "Preview"), 700);
    await wait(400);
    c.pause();
    await c.go(`/p/portfolio-bkh6`, 3500);
    c.resume();
    await wait(1600);
    await c.scroll(820, 2000);
    await wait(900);
    await c.scroll(900, 2000);
    await wait(600);
    return c.save("08-portfolio");
  },

  // ---- Smaller functions ----
  async "09-search"() {
    await c.go("/home", 2500);
    await c.record();
    await c.click(await $('[aria-label="Search Nia"]'), { after: 900 });
    await c.type("call sheet", 110);
    await wait(1600);
    for (let i = 0; i < 4; i++) { await page.keyboard.press("ArrowDown"); await wait(450); }
    await c.moveTo(await c.byText("[role=option]", "Editorial shoot"), 700);
    await wait(1600);
    await page.keyboard.press("Escape");
    return c.save("09-search", { hold: 500 });
  },

  async "10-template-preview"() {
    await c.go("/templates", 2500);
    await c.record();
    await c.scroll(470, 900);
    const card = await $('main button[aria-label^="Call Sheet – Detailed,"]');
    await c.click(card, { ms: 600, after: 3800 });
    await c.click(await $('button[aria-label^="Next:"]'), { after: 3000 });
    await c.click(await $('button[aria-label="Close"]'), { after: 800 });
    return c.save("10-template-preview");
  },

  async "11-comments"() {
    await c.go(P + "?tab=comments", 2500);
    await c.moveTo({ x: 520, y: 600 }, 50);
    await c.record();
    await c.click(await $('textarea[aria-label="Add a comment"]'), { after: 300 });
    await c.type("Can we lock the showroom for Thursday morning? Lebo wants the north light.", 40);
    await wait(500);
    const sent = await tryClickText("main button", ["Post", "Comment", "Send"], { exact: true });
    if (!sent) await page.keyboard.press("Enter");
    await wait(2200);
    return c.save("11-comments");
  },

  async "12-dark-mode"() {
    await c.go("/settings/general", 2500);
    await c.record();
    await c.click(await c.byText("main button[role=radio]", "Dark", { exact: true }), { after: 1400 });
    await c.click(await $('nav a[href="/home"], header a[href="/home"]'), { after: 2600 });
    await c.click(await $('nav a[href="/explore"], header a[href="/explore"]'), { after: 2800 });
    const secs = await c.save("12-dark-mode");
    await c.go("/settings/general", 1500);
    await (await c.byText("main button[role=radio]", "Match my device", { exact: true })).click();
    await wait(1000);
    return secs;
  },

  async "13-project-filters"() {
    await c.go("/projects", 2500);
    await c.record();
    await c.click(await c.byText("main button", "Pre-production"), { after: 1300 });
    await c.click(await c.byText("main button", "Development"), { after: 1300 });
    await c.click(await c.byText("main button", "All stages"), { after: 1000 });
    await c.click(await c.byText("main button", "Sort"), { after: 1100 });
    await page.keyboard.press("Escape");
    await wait(300);
    await c.click(await $('main input[placeholder^="Search titles"]'), { after: 200 });
    await c.type("lens", 120);
    await wait(1600);
    return c.save("13-project-filters");
  },

  async "14-explore-creators"() {
    await c.go("/explore/creators", 3000);
    await c.record();
    await c.scroll(330, 1200);
    await c.click(await c.byText("main button", "Music video"), { after: 2000 });
    await c.click(await c.byText("main button", "Fashion film"), { after: 2000 });
    await c.scroll(450, 1600);
    await wait(800);
    return c.save("14-explore-creators");
  },

  async "15-new-project-form"() {
    await c.go("/projects", 2500);
    await c.record();
    await c.click(await c.byText("main button, main a", "New project"), { after: 1300 });
    await c.click(await c.byText("[role=dialog] a, [role=dialog] button", "Blank project"), { after: 300 });
    await urlChange(/\/projects\/new/);
    await wait(1800);
    await c.click(await $("#project-name"), { after: 200 });
    await c.type("Winter editorial");
    await c.click(await $("#project-description"), { after: 200 });
    await c.type("A fashion editorial on a Johannesburg rooftop: one shoot day, a crew of eight.", 25);
    await wait(1500);
    return c.save("15-new-project-form");
  },

  async "16-invoice"() {
    if (!state.workflowProject) throw new Error("run 02-workflow-new-project first");
    await c.go(state.workflowProject + "?tab=documents", 2500);
    const href = await page.$eval('main a[href^="/templates/D04"]', (a) => a.getAttribute("href"));
    await resetDoc(href, ["#invoice-metadata-invoice", "#line-items-1-description", "#line-items-1-rate", "#line-items-1-qty", "#line-items-2-description", "#line-items-2-rate", "#line-items-2-qty"], ["ZAR"]);
    await c.go(state.workflowProject + "?tab=documents", 2500);
    await c.record();
    await c.click(await $('main a[href^="/templates/D04"]'), { ms: 500, after: 2300 });
    const gotIt = await c.byText("button", "Got it", { exact: true }).catch(() => null);
    if (gotIt) await c.click(gotIt, { after: 800 });
    await c.click(await $("#invoice-metadata-invoice"), { after: 200 });
    await c.type("INV-0042");
    await c.click(await c.byText("main button[role=radio]", "ZAR", { exact: true }), { after: 600 });
    await c.click(await $("#line-items-1-description"), { after: 200 });
    await c.type("Photographer, half day", 28);
    await c.click(await $("#line-items-1-rate"), { after: 200 });
    await c.type("4500", 90);
    await c.click(await $("#line-items-1-qty"), { after: 200 });
    await c.type("1", 90);
    await c.click(await $("#line-items-2-description"), { after: 200 });
    await c.type("Retouching, per picture", 28);
    await c.click(await $("#line-items-2-rate"), { after: 200 });
    await c.type("350", 90);
    await c.click(await $("#line-items-2-qty"), { after: 200 });
    await c.type("12", 90);
    await page.keyboard.press("Tab");
    await c.scroll(300, 900);
    await wait(1400);
    return c.save("16-invoice");
  },

  // 2026-12-15: Final assets in folders, a box selection, Download selected, the gallery link's share row.
  async "17-final-assets"() {
    await c.go(F + "?tab=finals", 3000);
    await page.evaluate(() => { const h = document.querySelector("section#final-assets h2"); scrollTo(0, h.getBoundingClientRect().top + scrollY - 90); });
    await wait(1200);
    await c.record();
    await c.click(await c.byText("main button", "Selects"), { after: 1400 });
    await c.click(await c.byText("main button", "Portraits"), { after: 1400 });
    await c.click(await c.byText("main button", "All"), { after: 1200 });
    // Holding ⌘, a box from the first tile across the next two selects all three.
    const tiles = await page.$$('ul[aria-label="Final assets"] li > button[data-open]');
    const a = await tiles[0].boundingBox();
    const b = await tiles[2].boundingBox();
    await c.moveTo({ x: a.x + 40, y: a.y + 120 }, 700);
    await page.keyboard.down("Meta");
    await page.mouse.down();
    await c.moveTo({ x: b.x + b.width - 40, y: b.y + b.height - 120 }, 1300);
    await page.mouse.up();
    await page.keyboard.up("Meta");
    await wait(900);
    await c.moveTo(await c.byText("main button", "Download 3 selected"), 700);
    await wait(1300);
    await page.keyboard.press("Escape");
    await wait(700);
    await c.click(await $('button[aria-label="Share final assets"]'), { after: 800 });
    await c.moveTo(await $('[role="group"] button[aria-label="Copy link"]'), 500);
    await wait(1200);
    const secs = await c.save("17-final-assets", { hold: 500 });
    await page.keyboard.press("Escape");
    return secs;
  },
};

const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CLIPS);
const results = {};
for (const n of names) {
  try {
    results[n] = await CLIPS[n]();
  } catch (e) {
    results[n] = "FAILED: " + e.message;
    console.log(`FAILED ${n}: ${e.message}`);
    await page.screenshot({ path: path.join(OUT, `.fail-${n}.jpg`), type: "jpeg", quality: 50 }).catch(() => {});
    // A recording left running is stopped and thrown away.
    try { await c.save(".discard"); fs.rmSync(path.join(OUT, "clips/.discard.mp4"), { force: true }); } catch {}
  }
}
console.log(JSON.stringify(results, null, 1));
await c.close();
