// Review pack recorder (Ika, 2026-11-14): records short real-time clips and sharp screenshots of
// the local app for mentors and the investor deck. Signs in with test account 2 (never the demo
// accounts), light mode, desktop 1440 × 810. Clips are the app as it really runs, with a drawn
// cursor and click ring (headless Chrome has none), saved as 1920 × 1080 H.264 MP4.
// Screenshots are 2880 × 1620 PNG. Output: video/out/review-pack/.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import puppeteer from "puppeteer-core";

const BASE = "http://localhost:3000";
const ROOT = path.resolve(import.meta.dirname, "../..");
export const OUT = path.join(ROOT, "out/review-pack");
const FF_DIR = path.join(ROOT, "node_modules/@remotion/compositor-darwin-arm64");
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function ffmpeg(args) {
  const r = spawnSync(path.join(FF_DIR, "ffmpeg"), ["-hide_banner", "-loglevel", "error", "-y", ...args], {
    env: { ...process.env, DYLD_LIBRARY_PATH: FF_DIR },
    stdio: "inherit",
  });
  if (r.status !== 0) throw new Error("ffmpeg failed");
}

function env() {
  const file = path.join(ROOT, "../.env.local");
  return Object.fromEntries(
    fs.readFileSync(file, "utf8").split("\n").filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^"|"$/g, "")]),
  );
}

// A drawn cursor that follows the mouse, with a soft ring on each click. Lives in its own layer
// above everything; screenshots hide it.
const CURSOR = () => {
  const add = () => {
    if (document.getElementById("__pc")) return;
    const c = document.createElement("div");
    c.id = "__pc";
    c.innerHTML = `<svg width="26" height="26" viewBox="0 0 24 24"><path d="M5 3l14 8-6.2 1.6L10 19z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
    Object.assign(c.style, { position: "fixed", left: "-50px", top: "-50px", zIndex: 2147483647, pointerEvents: "none", transform: "translate(-4px,-3px)", filter: "drop-shadow(0 1px 2px rgba(0,0,0,.35))" });
    document.documentElement.appendChild(c);
    addEventListener("mousemove", (e) => { c.style.left = e.clientX + "px"; c.style.top = e.clientY + "px"; }, true);
    addEventListener("mousedown", (e) => {
      const r = document.createElement("div");
      Object.assign(r.style, { position: "fixed", left: e.clientX - 18 + "px", top: e.clientY - 18 + "px", width: "36px", height: "36px", borderRadius: "50%", background: "rgba(0,95,184,.22)", border: "2px solid rgba(0,95,184,.55)", zIndex: 2147483646, pointerEvents: "none", transition: "transform .45s ease-out, opacity .45s ease-out", transform: "scale(.4)", opacity: "1" });
      document.documentElement.appendChild(r);
      requestAnimationFrame(() => { r.style.transform = "scale(1.3)"; r.style.opacity = "0"; });
      setTimeout(() => r.remove(), 600);
    }, true);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add); else add();
};

// The test account is called "Test Crew": shown as a sample producer instead, on screen only.
const PERSONA = () => {
  const swap = (n) => {
    if (n.nodeType !== 3) return;
    let t = n.nodeValue;
    if (!t || !/Test|test|^\s*TC\s*$/.test(t)) return;
    t = t.replace(/Test Crew/g, "Naledi Khumalo").replace(/test\d*@niatechnologies\.co/g, "naledi@studionine.co").replace(/Welcome back, Test\b/g, "Welcome back, Naledi").replace(/^(\s*)TC(\s*)$/, "$1NK$2").replace(/^(,\s*)?Test$/, "$1Naledi");
    if (t !== n.nodeValue) n.nodeValue = t;
  };
  const walk = (root) => {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) swap(w.currentNode);
  };
  const go = () => {
    walk(document.body);
    new MutationObserver((ms) => ms.forEach((m) => {
      if (m.type === "characterData") swap(m.target);
      m.addedNodes.forEach((a) => (a.nodeType === 3 ? swap(a) : a.nodeType === 1 && walk(a)));
    })).observe(document.body, { subtree: true, childList: true, characterData: true });
  };
  if (document.body) go(); else document.addEventListener("DOMContentLoaded", go);
  // The beta's floating Feedback button stays out of the pictures.
  setInterval(() => {
    for (const b of document.querySelectorAll("button")) {
      if (b.textContent.trim() !== "Feedback") continue;
      for (let e = b; e && e !== document.body; e = e.parentElement) {
        if (getComputedStyle(e).position === "fixed") { e.style.visibility = "hidden"; break; }
      }
    }
  }, 700);
};

export async function start({ account = 2, theme = "light", motion = "no-preference" } = {}) {
  fs.mkdirSync(path.join(OUT, "clips"), { recursive: true });
  fs.mkdirSync(path.join(OUT, "screenshots"), { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    headless: true,
    // One cache for every run, so pictures from Supabase are downloaded once (free-plan egress).
    userDataDir: path.join(OUT, ".chrome"),
    args: ["--hide-scrollbars"],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 810, deviceScaleFactor: 2 });
  await page.emulateMediaFeatures([
    { name: "prefers-reduced-motion", value: motion },
    { name: "prefers-color-scheme", value: theme },
  ]);
  // Pictures from Supabase storage still load: these are one-off captures, not a test loop.
  const cdp = await page.createCDPSession();
  await cdp.send("Emulation.setFocusEmulationEnabled", { enabled: true });
  await page.evaluateOnNewDocument(CURSOR);
  await page.evaluateOnNewDocument(PERSONA);
  const keys = env();
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle2", timeout: 120000 });
  // Still signed in from an earlier run: the login page has moved on.
  if (await page.$('input[type="password"]')) {
    await page.type('input[type="email"]', keys[account === 2 ? "TEST_USER2_EMAIL" : "TEST_USER_EMAIL"]);
    await page.type('input[type="password"]', keys[account === 2 ? "TEST_USER2_PASSWORD" : "TEST_USER_PASSWORD"]);
    await Promise.all([page.waitForNavigation({ timeout: 120000 }).catch(() => {}), page.keyboard.press("Enter")]);
  }
  await wait(2000);

  let mouse = { x: 720, y: 405 };
  let rec = null;

  const tidy = () =>
    page.evaluate(() => {
      document.querySelectorAll("nextjs-portal").forEach((e) => (e.style.display = "none"));
      document.querySelectorAll("input, textarea, [contenteditable]").forEach((e) => (e.spellcheck = false));
    });

  const api = {
    page,
    browser,
    go: async (url, settle = 1500) => {
      try {
        await page.goto(BASE + url, { waitUntil: "networkidle2", timeout: 60000 });
      } catch (e) {
        if (e.name !== "TimeoutError") throw e;
        await wait(3000);
      }
      await tidy();
      await page.mouse.move(mouse.x, mouse.y);
      await wait(settle);
    },
    tidy,
    /** Screenshot of the viewport, cursor hidden. */
    shot: async (name, settle = 800) => {
      await wait(settle);
      await tidy();
      await page.evaluate(() => { const c = document.getElementById("__pc"); if (c) c.style.visibility = "hidden"; });
      await page.screenshot({ path: path.join(OUT, "screenshots", `${name}.png`) });
      await page.evaluate(() => { const c = document.getElementById("__pc"); if (c) c.style.visibility = ""; });
      console.log("shot", name);
    },
    /** The first visible element matching `selector` whose text starts with (or matches) `text`. */
    byText: async (selector, text, { exact = false } = {}) => {
      for (const el of await page.$$(selector)) {
        const ok = await el.evaluate((e, t, x) => {
          const s = e.textContent.trim().replace(/\s+/g, " ");
          const r = e.getBoundingClientRect();
          return (x ? s === t : s.startsWith(t)) && r.width > 0 && r.height > 0;
        }, text, exact);
        if (ok) return el;
      }
      throw new Error(`No ${selector} starting "${text}"`);
    },
    /** Glides the cursor to an element (or point) over `ms`, eased. */
    moveTo: async (target, ms = 650) => {
      let x, y;
      if (target && typeof target.boundingBox === "function") {
        const scrolled = await target.evaluate((e) => {
          const r = e.getBoundingClientRect();
          if (r.top >= 70 && r.bottom <= innerHeight - 20) return false;
          e.scrollIntoView({ block: "center", behavior: "smooth" });
          return true;
        });
        if (scrolled) await wait(500);
        const b = await target.boundingBox();
        if (!b) throw new Error("element not visible");
        x = b.x + b.width / 2;
        y = b.y + b.height / 2;
      } else ({ x, y } = target);
      const steps = Math.max(8, Math.round(ms / 16));
      const from = { ...mouse };
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        await page.mouse.move(from.x + (x - from.x) * e, from.y + (y - from.y) * e);
        await wait(16);
      }
      mouse = { x, y };
    },
    click: async (target, { ms = 650, after = 700 } = {}) => {
      await api.moveTo(target, ms);
      await wait(180);
      await page.mouse.down();
      await wait(70);
      await page.mouse.up();
      await wait(after);
    },
    type: async (text, delay = 55) => {
      await page.keyboard.type(text, { delay });
    },
    /** Smooth page scroll by `dy` pixels over `ms`. */
    scroll: async (dy, ms = 1200, sel = null) => {
      await page.evaluate((d, m, s) => {
        const el = s ? document.querySelector(s) : null;
        const t0 = performance.now();
        const y0 = el ? el.scrollTop : scrollY;
        const step = (now) => {
          const t = Math.min(1, (now - t0) / m);
          const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          if (el) el.scrollTop = y0 + d * e; else window.scrollTo(0, y0 + d * e);
          if (t < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }, dy, ms, sel);
      await wait(ms + 150);
    },
    /** Starts recording the screen (real time). */
    record: async () => {
      const frames = [];
      const s = await page.createCDPSession();
      s.on("Page.screencastFrame", (f) => {
        if (!rec || rec.paused) return void s.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
        frames.push({ data: f.data, t: f.metadata.timestamp - rec.offset });
        s.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
      });
      await s.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
      rec = { s, frames, t0: Date.now() / 1000, offset: 0, paused: 0 };
      await wait(150);
    },
    /** Leaves a stretch out of the clip (a page loading), then carries on. */
    pause: () => { rec.paused = Date.now() / 1000; },
    resume: () => { rec.offset += Date.now() / 1000 - rec.paused; rec.paused = 0; },
    /** Stops recording and writes clips/<name>.mp4 (30 fps, H.264). */
    save: async (name, { hold = 900 } = {}) => {
      await wait(hold);
      const end = Date.now() / 1000 - rec.offset;
      await rec.s.send("Page.stopScreencast");
      const { frames } = rec;
      rec = null;
      if (!frames.length) throw new Error("no frames");
      const tmp = path.join(OUT, ".frames", name);
      fs.rmSync(tmp, { recursive: true, force: true });
      fs.mkdirSync(tmp, { recursive: true });
      const list = [];
      frames.forEach((f, i) => {
        const file = path.join(tmp, `${String(i).padStart(5, "0")}.jpg`);
        fs.writeFileSync(file, Buffer.from(f.data, "base64"));
        const next = i + 1 < frames.length ? frames[i + 1].t : end;
        list.push(`file '${file}'`, `duration ${Math.max(0.001, next - f.t).toFixed(4)}`);
      });
      list.push(`file '${path.join(tmp, `${String(frames.length - 1).padStart(5, "0")}.jpg`)}'`);
      fs.writeFileSync(path.join(tmp, "list.txt"), list.join("\n"));
      const out = path.join(OUT, "clips", `${name}.mp4`);
      ffmpeg([
        "-f", "concat", "-safe", "0", "-i", path.join(tmp, "list.txt"),
        "-vf", "scale=1920:1080,format=yuv420p", "-fps_mode", "cfr", "-r", "30",
        "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-movflags", "+faststart", out,
      ]);
      fs.rmSync(tmp, { recursive: true, force: true });
      const secs = (end - frames[0].t).toFixed(1);
      console.log(`clip ${name}: ${secs}s, ${frames.length} frames`);
      return Number(secs);
    },
    close: () => browser.close(),
  };
  return api;
}
