// Free pictures for Gear's catalogue from Wikimedia Commons (docs/GEAR_SPEC.md, Pictures: the
// catalogue only ever shows a licensed picture). For each branded item in src/data/gear/catalog.json
// it searches Commons' files and keeps a picture only when its file name names the brand and every
// model code (FX3, 24-70mm, f1.4…) and its licence is free (CC BY, CC BY-SA, CC0, public domain).
// Nothing goes into the catalogue from here: it writes candidates and a contact sheet for Ika to
// approve, item by item.
//   node scripts/find-gear-commons-pictures.mjs
// Writes scripts/out/gear-commons-candidates.json and scripts/out/gear-commons-contact-sheet.html.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const UA = "NiaOS/1.0 (nia@niatechnologies.co)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const API = "https://commons.wikimedia.org/w/api.php?format=json&";

async function json(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    const r = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30000) }).catch(() => null);
    if (r?.ok) return r.json();
    await sleep(2000 * (i + 1));
  }
  return null;
}

const norm = (s) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/f\/(\d)/g, "f$1").replace(/[^a-z0-9.]+/g, " ").trim();
const squash = (s) => norm(s).replace(/[ .]/g, "");
const strip = (html = "") => html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

// The words that pin down the model: any word with a digit (FX3, 24-70mm, f1.4, 300C) and short
// all-capital codes (ARRI's "SXT", "LF"). Brand words don't count; the brand is checked on its own.
function modelTokens(item) {
  const brandWords = new Set(norm(item.brand).split(" "));
  return [...new Set(item.name.split(/[\s/(),]+/).filter(Boolean).flatMap((w) => {
    const n = norm(w).replace(/ /g, "");
    if (!n || brandWords.has(n)) return [];
    if (/\d/.test(n) || (/^[A-Z]{2,5}$/.test(w) && !["LED", "RGB", "HDMI", "SDI", "USB", "XLR", "ND"].includes(w))) return [n];
    return [];
  }))];
}

const FREE = /^(cc[ -]?by|cc[ -]?by[ -]?sa|cc0|public domain|pd)/i;
const PHOTO = /\.(jpe?g|png|webp|tiff?)$/i;

const catalog = JSON.parse(readFileSync("src/data/gear/catalog.json", "utf8"));
const branded = catalog.items.filter((i) => i.kind === "branded" && !i.retired);
const results = [];
let n = 0;

for (const item of branded) {
  n += 1;
  const tokens = modelTokens(item);
  const brand = squash(item.brand);
  const query = `${item.brand} ${item.name.replace(new RegExp(`^${item.brand}\\s*`, "i"), "")}`;
  const search = await json(`${API}action=query&list=search&srnamespace=6&srlimit=20&srsearch=${encodeURIComponent(query)}`);
  const titles = (search?.query?.search ?? []).map((s) => s.title).filter((t) => {
    if (!PHOTO.test(t)) return false;
    const file = squash(t);
    // Without a model code there's nothing to tell one product from the next: skip.
    return tokens.length > 0 && file.includes(brand) && tokens.every((tok) => file.includes(tok.replace(/[ .]/g, "")));
  });
  let picks = [];
  if (titles.length) {
    const info = await json(`${API}action=query&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=500&titles=${encodeURIComponent(titles.slice(0, 10).join("|"))}`);
    picks = Object.values(info?.query?.pages ?? {}).flatMap((page) => {
      const ii = page.imageinfo?.[0];
      const meta = ii?.extmetadata ?? {};
      const licence = strip(meta.LicenseShortName?.value);
      if (!ii?.thumburl || !FREE.test(licence) || /non-free|fair use/i.test(licence)) return [];
      return [{
        file: page.title,
        src: ii.thumburl.split("?")[0],
        page: ii.descriptionurl,
        width: ii.width,
        height: ii.height,
        author: strip(meta.Artist?.value).slice(0, 120) || "Unknown author",
        licence,
      }];
    });
    // Fewest extra words first: "Sony FX3.jpg" before "Sony FX3 on a gimbal at a wedding.jpg".
    picks.sort((a, b) => a.file.length - b.file.length);
  }
  results.push({ id: item.id, name: item.name, brand: item.brand, department: item.department, tokens, candidates: picks.slice(0, 3) });
  if (n % 25 === 0) console.log(`${n}/${branded.length} searched, ${results.filter((r) => r.candidates.length).length} with a picture`);
  await sleep(250);
}

mkdirSync("scripts/out", { recursive: true });
writeFileSync("scripts/out/gear-commons-candidates.json", JSON.stringify(results, null, 1) + "\n");

const found = results.filter((r) => r.candidates.length);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const cards = found.map((r) => `<section><h2>${esc(r.name)} <small>${esc(r.id)}</small></h2><div class="row">${r.candidates
  .map((c, i) => `<figure><a href="${esc(c.page)}" target="_blank" rel="noreferrer"><img loading="lazy" src="${esc(c.src)}" alt=""></a><figcaption>${i + 1}. ${esc(c.file.replace(/^File:/, ""))}<br>${esc(c.author)} · ${esc(c.licence)}</figcaption></figure>`)
  .join("")}</div></section>`).join("\n");
writeFileSync("scripts/out/gear-commons-contact-sheet.html", `<!doctype html><meta charset="utf-8"><title>Gear pictures from Commons</title>
<style>body{font:14px system-ui;margin:24px;color:#1f1f1f}h1{font-size:22px}h2{font-size:15px;margin:24px 0 8px}small{color:#777;font-weight:400}.row{display:flex;gap:12px}figure{margin:0;width:220px}img{width:220px;height:160px;object-fit:contain;background:#f2f2f2;border-radius:8px}figcaption{font-size:12px;color:#555;margin-top:4px}</style>
<h1>Gear pictures from Commons: ${found.length} of ${results.length} branded items</h1><p>Pick one per item (or none if it isn't the right product or isn't a clean product shot). Click a picture for its Commons page and licence.</p>
${cards}`);
console.log(`Done: ${found.length} of ${results.length} branded items have a free picture to review.`);
