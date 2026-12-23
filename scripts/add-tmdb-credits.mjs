// Cast and crew from TMDB where Wikidata leaves a title empty or thin (Ika, 2026-12-23: 70 of
// Explore's titles listed no cast, so the people in them couldn't find themselves). Fills each
// title with fewer than twelve cast up to twelve, and adds the key crew roles it has none of
// (creator or director, writers, producers, director of photography, editor, music, production
// and costume design). Rows from TMDB are marked `from: "tmdb"`, so pages can say so.
//
// A title is matched only when TMDB can confirm it: by its IMDb id, then its Wikidata id (when
// the names agree), else a search that finds exactly one film or series with the same name (and
// year, when known).
// Each person is matched to someone already on Explore, so nobody shows twice: by the Wikidata id
// TMDB gives, then by the TMDB ids in explore-credits-checked.json, then by the same name. No
// TMDB photos (pictures of people only with consent: Commons photos or initials).
//
// build-explore-credits.mjs runs it after every build. On its own (needs TMDB_API_KEY):
//   node --env-file=.env.local scripts/add-tmdb-credits.mjs           (titles not looked up yet)
//   node --env-file=.env.local scripts/add-tmdb-credits.mjs --again   (every thin title again)
import { readFile, writeFile } from "node:fs/promises";
import { exploreTitles } from "./explore-titles.mjs";

const CREDITS = "src/features/explore/film-credits.json";
const PEOPLE = "src/features/explore/film-people.json";
const CHECKED = "scripts/explore-credits-checked.json";
const CAST_LIMIT = 12;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// TMDB's crew jobs, in Explore's words, and how many of each a title keeps.
const JOBS = {
  Director: ["Director", 3],
  Screenplay: ["Writer", 3],
  Writer: ["Writer", 3],
  Teleplay: ["Writer", 3],
  Producer: ["Producer", 3],
  "Director of Photography": ["Director of Photography", 2],
  Editor: ["Editor", 2],
  "Original Music Composer": ["Music", 2],
  "Production Design": ["Production Designer", 2],
  "Costume Design": ["Costume Designer", 2],
};
// A series has a director and writers per episode: it credits its creators instead.
const SERIES_SKIP = new Set(["Director", "Writer"]);

// Titles whose ids on Explore point at another work, left alone until they're corrected.
const SKIP = new Set([
  "the-body", // its IMDb and Wikidata ids are the 2026 film Over Your Dead Body
]);

const plain = (s) => (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export async function addTmdbCredits({ again = false } = {}) {
  const KEY = process.env.TMDB_API_KEY;
  if (!KEY) {
    console.log("TMDB credits skipped: needs TMDB_API_KEY (node --env-file=.env.local …)");
    return;
  }
  const bearer = KEY.length > 40;
  async function tmdb(path, tries = 4) {
    const url = `https://api.themoviedb.org/3${path}${path.includes("?") ? "&" : "?"}${bearer ? "" : `api_key=${KEY}`}`;
    for (let i = 0; i < tries; i++) {
      const r = await fetch(url, { headers: bearer ? { Authorization: `Bearer ${KEY}` } : {}, signal: AbortSignal.timeout(30000) }).catch(() => null);
      if (r?.ok) {
        await sleep(40);
        return r.json();
      }
      if (r?.status === 404) return null;
      await sleep(1500 * (i + 1));
    }
    return null;
  }

  const credits = JSON.parse(await readFile(CREDITS, "utf8"));
  const people = JSON.parse(await readFile(PEOPLE, "utf8"));
  const checked = JSON.parse(await readFile(CHECKED, "utf8"));

  // TMDB person id → Explore person id: people matched before, then the hand-checked aliases.
  const byTmdb = new Map();
  for (const [id, p] of Object.entries(people)) if (p.tmdb) byTmdb.set(p.tmdb, id);
  for (const [id, p] of Object.entries(checked.people)) for (const t of [p.tmdb ?? []].flat()) byTmdb.set(t, id);
  const byName = new Map();
  for (const [id, p] of Object.entries(people)) byName.set(plain(p.name), [...(byName.get(plain(p.name)) ?? []), id]);

  async function personId(tp) {
    if (byTmdb.has(tp.id)) return byTmdb.get(tp.id);
    const ext = await tmdb(`/person/${tp.id}/external_ids`);
    const sameName = byName.get(plain(tp.name)) ?? [];
    // Their Wikidata id is who they are; without one, the only person on Explore with their name.
    const id = ext?.wikidata_id || (sameName.length === 1 ? sameName[0] : `tmdb-${tp.id}`);
    if (!people[id]) {
      people[id] = { name: tp.name };
      byName.set(plain(tp.name), [...sameName, id]);
    }
    people[id].tmdb ??= tp.id;
    byTmdb.set(tp.id, id);
    return id;
  }

  // Whether a TMDB result is this title: its name (or the name in brackets, "Inxeba (The Wound)"),
  // and its year give or take one, when known.
  function sameWork(x, t) {
    const ours = [t.title, ...(t.title.match(/\(([^)]+)\)/)?.slice(1) ?? []), t.title.replace(/\s*\([^)]*\)/g, "")].map(plain);
    const names = [x.title, x.name, x.original_title, x.original_name].map(plain).filter(Boolean);
    const year = Number((x.release_date ?? x.first_air_date ?? "").slice(0, 4)) || null;
    return names.some((n) => ours.includes(n)) && (!t.year || !year || Math.abs(year - t.year) <= 1);
  }

  // The title on TMDB, or null when it can't be confirmed. An IMDb id was added by hand, so it is
  // trusted; a Wikidata id came from a search (it once matched "Go!" to "StuGo"), so its result
  // must also have the same name. A press-kit film's Wikidata id comes from its Wikipedia page.
  async function findTitle(t, qid) {
    const kind = t.series ? "tv" : "movie";
    for (const [value, source] of [
      [t.imdb, "imdb_id"],
      [qid, "wikidata_id"],
    ]) {
      if (!value) continue;
      const r = await tmdb(`/find/${value}?external_source=${source}`);
      // Its own kind first; Explore's type and TMDB's sometimes differ (a TV film, a miniseries).
      for (const k of [kind, kind === "tv" ? "movie" : "tv"]) {
        const hit = r?.[`${k}_results`]?.[0];
        if (hit && (source === "imdb_id" || !t.title || sameWork(hit, t))) return { id: hit.id, kind: k };
      }
    }
    if (!t.title) return null;
    const r = await tmdb(`/search/${kind}?query=${encodeURIComponent(t.title)}`);
    const same = (r?.results ?? []).filter((x) => {
      const names = [x.title, x.name, x.original_title, x.original_name].map(plain);
      const year = Number((x.release_date ?? x.first_air_date ?? "").slice(0, 4)) || null;
      return names.includes(plain(t.title)) && (!t.year || year === t.year);
    });
    return same.length === 1 ? { id: same[0].id, kind } : null;
  }

  const titles = await exploreTitles();
  const castOf = (rows) => rows.filter((r) => r.role.split(", ").includes("Cast"));
  const todo = titles.filter((t) => {
    if (SKIP.has(t.slug)) return false;
    const entry = credits[t.slug];
    if (entry && "tmdb" in entry && !again) return false;
    return castOf(entry?.people ?? []).length < CAST_LIMIT;
  });
  console.log(`TMDB: ${todo.length} thin titles to look up`);

  let matched = 0;
  let added = 0;
  for (const t of todo) {
    const entry = (credits[t.slug] ??= { qid: null, people: [] });
    const found = await findTitle(t, entry.qid);
    entry.tmdb = found?.id ?? null;
    if (!found) {
      console.log(`  not on TMDB (or not sure): ${t.slug}`);
      continue;
    }
    matched += 1;
    const base = `/${found.kind}/${found.id}`;
    const data = await tmdb(found.kind === "tv" ? `${base}/aggregate_credits` : `${base}/credits`);
    const show = found.kind === "tv" ? await tmdb(base) : null;
    if (!data) continue;
    const rows = entry.people;
    // Someone already on the title, by id or by name (TMDB and Wikidata sometimes hold one person
    // under two Wikidata ids).
    const on = (id, name) => rows.find((r) => r.id === id || (name && plain(people[r.id]?.name) === plain(name)));

    // Cast in TMDB's billing order, up to twelve, after the cast already there.
    for (const c of data.cast ?? []) {
      if (castOf(rows).length >= CAST_LIMIT) break;
      const id = await personId(c);
      if (on(id, c.name)) continue;
      const character = found.kind === "tv" ? (c.roles ?? []).toSorted((a, b) => b.episode_count - a.episode_count)[0]?.character : c.character;
      const at = rows.findLastIndex((r) => r.role.split(", ").includes("Cast")) + 1;
      rows.splice(at, 0, { id, role: "Cast", ...(character?.trim() ? { character: character.trim() } : {}), from: "tmdb" });
      added += 1;
    }

    // Crew roles the title has none of yet.
    const has = new Set(rows.flatMap((r) => r.role.split(", ")));
    const crew = [];
    for (const p of show?.created_by ?? []) crew.push({ person: p, role: "Creator", n: Infinity });
    for (const p of data.crew ?? []) {
      for (const job of p.jobs ?? [{ job: p.job, episode_count: 1 }]) {
        const [role] = JOBS[job.job] ?? [];
        if (!role || (found.kind === "tv" && SERIES_SKIP.has(role))) continue;
        crew.push({ person: p, role, n: job.episode_count ?? 1 });
      }
    }
    const taken = new Map();
    for (const c of crew.toSorted((a, b) => b.n - a.n)) {
      if (has.has(c.role)) continue;
      const limit = c.role === "Creator" ? Infinity : (Object.values(JOBS).find(([r]) => r === c.role)?.[1] ?? 2);
      if ((taken.get(c.role) ?? 0) >= limit) continue;
      const id = await personId(c.person);
      const row = on(id, c.person.name);
      if (row) {
        if (row.role.split(", ").includes(c.role)) continue;
        if (row.from !== "tmdb") continue; // a Wikidata row stays as Wikidata has it
        row.role = `${row.role}, ${c.role}`;
      } else {
        rows.push({ id, role: c.role, from: "tmdb" });
        added += 1;
      }
      taken.set(c.role, (taken.get(c.role) ?? 0) + 1);
    }
  }

  const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(CREDITS, JSON.stringify(sorted(credits), null, 1) + "\n");
  await writeFile(PEOPLE, JSON.stringify(sorted(people), null, 1) + "\n");
  console.log(`TMDB: ${matched} of ${todo.length} titles matched, ${added} credits added`);
}

if (import.meta.url === `file://${process.argv[1]}`) await addTmdbCredits({ again: process.argv.includes("--again") });
