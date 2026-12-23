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
// TMDB gives, then by the TMDB ids in explore-credits-checked.json, then by the same name.
//
// Photos (Ika, 2026-12-23: "profile pictures from TMDB are acceptable"): someone without a free
// Commons photo gets their TMDB profile photo, credited to TMDB on their page. addTmdbPhotos also
// finds them for film people already on Explore, by their TMDB or Wikidata id.
//
// build-explore-credits.mjs runs it after every build. On its own (needs TMDB_API_KEY):
//   node --env-file=.env.local scripts/add-tmdb-credits.mjs           (titles not looked up yet)
//   node --env-file=.env.local scripts/add-tmdb-credits.mjs --again   (every thin title, and
//                                                                       everyone without a photo, again)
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

// TMDB's API, or null without a key.
function tmdbClient() {
  const KEY = process.env.TMDB_API_KEY;
  if (!KEY) {
    console.log("TMDB skipped: needs TMDB_API_KEY (node --env-file=.env.local …)");
    return null;
  }
  const bearer = KEY.length > 40;
  return async function tmdb(path, tries = 4) {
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
  };
}

/** A TMDB profile photo, in the shape Commons photos have (film-people.ts), credited to TMDB. */
const tmdbPhoto = (tmdbId, path) => ({ src: `https://image.tmdb.org/t/p/w185${path}`, page: `https://www.themoviedb.org/person/${tmdbId}`, author: "TMDB", licence: "TMDB", source: "tmdb" });

export async function addTmdbCredits({ again = false } = {}) {
  const tmdb = tmdbClient();
  if (!tmdb) return;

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
    if (!people[id].photo && tp.profile_path) people[id].photo = tmdbPhoto(tp.id, tp.profile_path);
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

/** TMDB profile photos for film people with no Commons photo: by their TMDB id, else their
 * Wikidata id. Someone TMDB has no photo of is marked (`tmdbPhoto: false`) and asked again only
 * with --again. A Commons photo always wins. */
export async function addTmdbPhotos({ again = false } = {}) {
  const tmdb = tmdbClient();
  if (!tmdb) return;
  const people = JSON.parse(await readFile(PEOPLE, "utf8"));
  // People checked by hand carry their TMDB id in explore-credits-checked.json.
  const checked = JSON.parse(await readFile(CHECKED, "utf8"));
  for (const [id, c] of Object.entries(checked.people)) {
    const alias = [c.tmdb ?? []].flat()[0];
    if (people[id] && alias && !people[id].tmdb) {
      people[id].tmdb = alias;
      delete people[id].tmdbPhoto;
    }
  }
  const todo = Object.entries(people).filter(([id, p]) => !p.photo && (again || p.tmdbPhoto !== false) && (p.tmdb || /^Q\d+$/.test(id)));
  console.log(`TMDB photos: ${todo.length} people to look up`);
  let found = 0;
  // A few at a time: thousands of people, and TMDB allows about forty requests a second.
  for (let i = 0; i < todo.length; i += 6) {
    await Promise.all(
      todo.slice(i, i + 6).map(async ([id, p]) => {
        let tmdbId = p.tmdb ?? null;
        let path = null;
        if (tmdbId) path = (await tmdb(`/person/${tmdbId}`))?.profile_path ?? null;
        else {
          const hit = (await tmdb(`/find/${id}?external_source=wikidata_id`))?.person_results?.[0];
          if (hit) [tmdbId, path] = [hit.id, hit.profile_path ?? null];
        }
        if (tmdbId) p.tmdb = tmdbId;
        if (path) {
          p.photo = tmdbPhoto(tmdbId, path);
          delete p.tmdbPhoto;
          found += 1;
        } else p.tmdbPhoto = false;
      }),
    );
    if (i % 600 === 0) console.log(`  ${i} of ${todo.length}`);
  }
  const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(PEOPLE, JSON.stringify(sorted(people), null, 1) + "\n");
  console.log(`TMDB photos: ${found} added`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const again = process.argv.includes("--again");
  await addTmdbCredits({ again });
  await addTmdbPhotos({ again });
}
