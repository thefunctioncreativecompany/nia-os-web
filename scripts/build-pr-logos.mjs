// NiaPR: a logo for every organization whose website publishes one (Ika, 2026-12-02: "profile
// picture logos for any that are available publicly").
//
// Only Explore's organizations (source "nia-explore"): this repository is public, and the
// organizations in the licensed directory are part of what's licensed, so neither their list nor
// their logos may be committed here. Their logos wait for a private home (Ika to decide).
//
//   node --env-file=.env.local scripts/build-pr-logos.mjs [--only=variety.com] [--refresh]
//
// For each organization's website (pr_organizations.domain), in this order:
//   1. the site's own icons, as its home page declares them (apple-touch-icon, then icon links,
//      largest first), then /apple-touch-icon.png;
//   2. DuckDuckGo's public icon service, only when the site has none of its own.
// An icon smaller than 32px, or one that is blank, is left out: those organizations keep their
// initials. Each logo is saved as a 96px WebP square in public/pr-logos/, named by a hash of the
// domain (the file names don't list the directory), with src/features/pr/logos.json mapping
// domain → file. They're served by Nia itself: no Supabase traffic, and people's browsers never
// call the organizations' sites. Rerun to pick up organizations added since; --refresh fetches
// every domain again.

import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT_DIR = path.join(ROOT, "public/pr-logos");
const MAP = path.join(ROOT, "src/features/pr/logos.json");
const SIZE = 96;
const MIN = 32;
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, ...v] = a.replace(/^--/, "").split("=");
  return [k, v.length ? v.join("=") : true];
}));

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local");
  process.exit(1);
}
const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

const domains = new Set();
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from("pr_organizations").select("domain").eq("source_id", "nia-explore").is("deleted_at", null).not("domain", "is", null).range(from, from + 999);
  if (error) throw error;
  for (const o of data) domains.add(o.domain.toLowerCase());
  if (data.length < 1000) break;
}
const map = JSON.parse(await readFile(MAP, "utf8").catch(() => "{}"));
const todo = [...domains].filter((d) => (args.only ? d === args.only : args.refresh || !(d in map))).sort();
console.log(`${domains.size} websites; ${todo.length} to look up.`);
await mkdir(OUT_DIR, { recursive: true });

async function get(href, accept, ms = 8000) {
  try {
    const res = await fetch(href, { headers: { "user-agent": UA, accept }, redirect: "follow", signal: AbortSignal.timeout(ms) });
    if (!res.ok) return null;
    return res;
  } catch {
    return null;
  }
}

// The icons a home page declares, largest first.
async function declaredIcons(domain) {
  const res = await get(`https://${domain}/`, "text/html");
  if (!res || !/html/.test(res.headers.get("content-type") ?? "")) return [];
  // The body can still time out while it downloads.
  const html = (await res.text().catch(() => "")).slice(0, 300_000);
  const base = res.url;
  const icons = [];
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const rel = tag.match(/\brel\s*=\s*["']?([^"'>]+)/i)?.[1]?.toLowerCase() ?? "";
    if (!/(^|\s)(apple-touch-icon(-precomposed)?|icon|shortcut icon)(\s|$)/.test(rel)) continue;
    const href = tag.match(/\bhref\s*=\s*["']?([^"'\s>]+)/i)?.[1];
    if (!href || href.startsWith("data:")) continue;
    const sizes = tag.match(/\bsizes\s*=\s*["']?(\d+)x\d+/i)?.[1];
    const apple = rel.includes("apple");
    try {
      icons.push({ href: new URL(href.replace(/&amp;/g, "&"), base).href, size: Number(sizes) || (apple ? 180 : 0), apple });
    } catch {
      /* a broken href */
    }
  }
  return icons.sort((a, b) => b.size - a.size || Number(b.apple) - Number(a.apple));
}

// A usable square logo from an image, or null: big enough, and not blank.
async function toLogo(buffer) {
  try {
    const img = sharp(buffer, { density: 300 });
    const meta = await img.metadata();
    if (!meta.width || !meta.height || Math.min(meta.width, meta.height) < MIN) return null;
    const sized = await img.resize(SIZE, SIZE, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 0 } }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    // How light the visible part is: a white logo on a see-through background vanishes on the
    // white circle it's shown on, so it gets a dark one of its own instead.
    const px = sized.data;
    let seen = 0;
    let light = 0;
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] < 128) continue;
      seen += 1;
      if (px[i] + px[i + 1] + px[i + 2] > 3 * 225) light += 1;
    }
    if (seen === 0) return null;
    const onDark = light / seen > 0.85 && seen < px.length / 4;
    const raw = { raw: { width: sized.info.width, height: sized.info.height, channels: 4 } };
    const out = await sharp(px, raw)
      .flatten({ background: onDark ? { r: 31, g: 31, b: 31 } : { r: 255, g: 255, b: 255 } })
      .webp({ quality: 82 })
      .toBuffer();
    // Blank: one flat colour once it sits on its background.
    const { channels } = await sharp(out).stats();
    return channels.slice(0, 3).every((c) => c.stdev < 2) ? null : out;
  } catch {
    return null;
  }
}

async function fetchImage(href) {
  const res = await get(href, "image/*");
  if (!res) return null;
  const type = res.headers.get("content-type") ?? "";
  if (/html|json|text\/plain/.test(type)) return null;
  const body = await res.arrayBuffer().catch(() => null);
  if (!body) return null;
  const buf = Buffer.from(body);
  return buf.length > 100 && buf.length < 3_000_000 ? buf : null;
}

// Icons that aren't the organization's own logo, so they keep their initials: checked by eye on
// the contact sheet (2026-12-02).
const NOT_A_LOGO = {
  "kaist455.com": "WordPress's own icon",
  "eckhauslatta.com": "a photo of a person (pictures of people only with consent)",
};

async function logoFor(domain) {
  if (Object.hasOwn(NOT_A_LOGO, domain)) return null;
  const candidates = [...(await declaredIcons(domain)).map((i) => i.href), `https://${domain}/apple-touch-icon.png`];
  for (const href of [...new Set(candidates)].slice(0, 5)) {
    const buf = await fetchImage(href);
    const logo = buf && (await toLogo(buf));
    if (logo) return { logo, from: "site" };
  }
  const buf = await fetchImage(`https://icons.duckduckgo.com/ip3/${domain}.ico`);
  const logo = buf && (await toLogo(buf));
  return logo ? { logo, from: "duckduckgo" } : null;
}

// Saved as it goes, so a stopped run keeps what it found.
const save = async () => {
  const sorted = Object.fromEntries(Object.entries(map).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(MAP, `${JSON.stringify(sorted, null, 1)}\n`);
  return sorted;
};
const file = (domain) => `${createHash("sha1").update(domain).digest("hex").slice(0, 12)}.webp`;
const tally = { site: 0, duckduckgo: 0, none: 0 };
let done = 0;
const queue = [...todo];
await Promise.all(
  Array.from({ length: 12 }, async () => {
    while (queue.length) {
      const domain = queue.shift();
      const found = await logoFor(domain);
      if (found) {
        await writeFile(path.join(OUT_DIR, file(domain)), found.logo);
        map[domain] = file(domain);
        tally[found.from] += 1;
      } else {
        // Remembered as none, so a rerun doesn't ask again (--refresh does).
        map[domain] = null;
        tally.none += 1;
      }
      if (++done % 50 === 0) {
        console.log(`  ${done}/${todo.length}`);
        await save();
      }
    }
  }),
);

// A website builder's stock icon is the same picture on unrelated sites (two PR agencies on
// Squarespace's house): an image shared by different names is no one's logo. One organization
// on two addresses (laphil.com and laphil.org) keeps it.
const nameOf = (domain) => domain.split(".").slice(-2)[0];
const byImage = new Map();
for (const [domain, f] of Object.entries(map)) {
  if (!f) continue;
  const key = createHash("md5").update(await readFile(path.join(OUT_DIR, f))).digest("hex");
  byImage.set(key, [...(byImage.get(key) ?? []), domain]);
}
for (const shared of byImage.values()) {
  if (shared.length < 2 || new Set(shared.map(nameOf)).size === 1) continue;
  console.log(`  Stock icon, left out: ${shared.join(", ")}`);
  for (const domain of shared) {
    await rm(path.join(OUT_DIR, map[domain]), { force: true });
    map[domain] = null;
  }
}
for (const domain of Object.keys(NOT_A_LOGO)) {
  if (map[domain]) await rm(path.join(OUT_DIR, map[domain]), { force: true });
  if (domain in map) map[domain] = null;
}

const sorted = await save();
const have = Object.values(sorted).filter(Boolean).length;
console.log(`From the sites: ${tally.site}; from DuckDuckGo: ${tally.duckduckgo}; none: ${tally.none}. Logos now: ${have} of ${Object.keys(sorted).length} websites.`);
// Open connections to slow sites can keep Node running after the work is done.
process.exit(0);
