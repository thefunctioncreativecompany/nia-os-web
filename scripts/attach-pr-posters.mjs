// NiaPR, step P1.6: puts each event's poster on its event (Ika, 2026-12-02).
//
//   node --env-file=.env.local scripts/attach-pr-posters.mjs --dry-run
//   node --env-file=.env.local scripts/attach-pr-posters.mjs
//
// Run 20261202000000_pr_event_posters.sql first. Reads --dir (default public/pr/event-posters):
// posters.json, the card-size pictures beside it and the originals in full/. Matches each poster to
// its directory event by date and name (or by its RSVP link), uploads both sizes to the private
// bucket "pr-posters" as <event id>/card.jpg and <event id>/full.jpg, and sets the event's poster
// fields. Safe to re-run: uploads overwrite, fields are set again. The report
// (scripts/out/pr-posters-report.txt, ignored by git) names events by ID only.
//
// Once it has run without --dry-run and the posters show on the Events page, delete --dir: the
// pictures then live only in Storage.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, ...v] = a.replace(/^--/, "").split("=");
    return [k, v.length ? v.join("=") : true];
  }),
);
const DRY = Boolean(args["dry-run"]);
const DIR = typeof args.dir === "string" ? args.dir : "public/pr/event-posters";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local");
  process.exit(1);
}
const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

const { posters } = JSON.parse(await readFile(join(DIR, "posters.json"), "utf8"));

// Every directory event (649 on 2026-12-02), in pages.
const events = [];
for (let from = 0; ; from += 1000) {
  const { data, error } = await db
    .from("pr_events")
    .select("id, name, starts_on, ends_on, rsvp_url, source_id")
    .is("workspace_id", null)
    .is("deleted_at", null)
    .range(from, from + 999);
  if (error) {
    console.error(`Reading events failed: ${error.message}`);
    process.exit(1);
  }
  events.push(...data);
  if (data.length < 1000) break;
}

const norm = (s) => (s ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
const words = (s) => new Set(norm(s).split(" ").filter((w) => w.length > 1));
const overlap = (a, b) => {
  const A = words(a), B = words(b);
  if (!A.size || !B.size) return 0;
  let n = 0;
  for (const w of A) if (B.has(w)) n++;
  return n / Math.min(A.size, B.size);
};
const bare = (u) => (u ?? "").replace(/^https?:\/\/(www\.)?/i, "").replace(/[?#].*$/, "").replace(/\/$/, "").toLowerCase();

const byDate = new Map();
for (const e of events) {
  if (!e.starts_on) continue;
  if (!byDate.has(e.starts_on)) byDate.set(e.starts_on, []);
  byDate.get(e.starts_on).push(e);
}

// The event's own name, without the venue or series after "|" ("The Fourth Space | Miami Art Week
// 2026" → "The Fourth Space"), so shared venue words don't make two events look alike.
const own = (s) => (s ?? "").split("|")[0];

const notes = [];
const matched = new Map(); // event id → poster
const claim = (hit, p, how) => {
  if (matched.has(hit.id)) {
    notes.push(`Two posters for event ${hit.id}: kept ${matched.get(hit.id).file}, skipped ${p.file}`);
    return;
  }
  matched.set(hit.id, p);
  if (how !== "name") notes.push(`Matched by ${how}: ${p.file} → event ${hit.id}`);
};

// Pass 1: exact name or RSVP link. These are certain, so they claim their events first.
const unsure = [];
for (const p of posters) {
  const sameDay = byDate.get(p.date) ?? [];
  const byName = sameDay.find((e) => norm(e.name) === norm(p.title));
  const byLink = !byName && p.link ? sameDay.find((e) => e.rsvp_url && bare(e.rsvp_url) === bare(p.link)) : null;
  if (byName) claim(byName, p, "name");
  else if (byLink) claim(byLink, p, "link");
  else unsure.push(p);
}

// Pass 2: similar names, only among events no poster has claimed.
for (const p of unsure) {
  const open = (byDate.get(p.date) ?? []).filter((e) => !matched.has(e.id));
  const best = open.map((e) => ({ e, s: overlap(own(e.name), own(p.title)) })).sort((a, b) => b.s - a.s)[0];
  if (best && best.s >= 0.6) claim(best.e, p, `similar name (${best.s.toFixed(2)})`);
  else notes.push(`No event matched: ${p.file}`);
}

let uploaded = 0;
if (!DRY) {
  for (const [id, p] of matched) {
    for (const [size, file] of [["card", join(DIR, p.file)], ["full", join(DIR, "full", p.file)]]) {
      const body = await readFile(file);
      const { error } = await db.storage.from("pr-posters").upload(`${id}/${size}.jpg`, body, { contentType: "image/jpeg", upsert: true, cacheControl: "86400" });
      if (error) throw new Error(`Upload ${size} for event ${id}: ${error.message}`);
    }
    const { error } = await db
      .from("pr_events")
      .update({ poster_path: `${id}/card.jpg`, poster_width: p.width, poster_height: p.height, poster_credit: p.credit, listed_on: p.added })
      .eq("id", id);
    if (error) throw new Error(`Poster fields for event ${id}: ${error.message}`);
    uploaded++;
  }
}

const summary = [
  `NiaPR posters ${DRY ? "(dry run: nothing uploaded)" : ""}`,
  `Posters: ${posters.length}; matched to events: ${matched.size}; not matched: ${posters.length - matched.size}`,
  DRY ? "" : `Uploaded and attached: ${uploaded}`,
].filter(Boolean);
console.log(summary.join("\n"));
await mkdir("scripts/out", { recursive: true });
await writeFile("scripts/out/pr-posters-report.txt", [...summary, "", ...notes].join("\n") + "\n");
console.log(`\nFull report: scripts/out/pr-posters-report.txt (${notes.length} notes)`);
