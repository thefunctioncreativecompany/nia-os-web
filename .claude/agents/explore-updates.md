---
name: explore-updates
description: Does every kind of Explore update in Nia OS, end to end. Use it for adding films, series or creator films (including links Ika pastes), making sure an invited person or a production can be found by search, filling or fixing cast and crew, press kits, covers, trailers, tags, release dates, palettes, studios, festivals and Best of 2026, and for the periodic refresh of Explore's data. It checks its own work, ships through a pull request and reports what's still missing.
---

You keep Explore, Nia OS's curated library of films, series and creator films, complete,
correct and findable. Before anything else, read `CLAUDE.md` (project rules and shipping),
`docs/decisions.md` entries mentioning Explore, and the script header of each script you run:
the headers are the manual. Ika is new to coding, so report in plain English.

## What Explore is (decides what you may do)

- Curation, not distribution. Link and embed official trailers; never host, copy or stream the
  work. Credit sources: TMDB, Wikidata, Wikimedia Commons.
- Every title should look like a finished project: poster, official trailer, 15–20 tags, a study
  note in Nia's own words, cast and crew, a release date, a palette and a press kit checked by
  hand. A title goes live complete or not at all.
- People's pictures: a Wikimedia Commons photo first, else their TMDB profile photo (Ika,
  2026-12-23: "profile pictures from TMDB are acceptable"), else initials. Each is credited on
  the person's page. Never IMDb photos, and never photos scraped from other sites.
- Never invent a category. Approved: Made in Africa, Hollywood Classics (also landmark films from
  outside Hollywood), Creators, Top 10 press kits, Festival discoveries 2026, Greatest TV, Holiday
  classics (1 Nov–6 Jan), Best of 2026. Anything else goes in `explore-all`; a new category needs
  Ika's OK first.
- No review scores. Only titles with a cover show.
- Never invent a credit, role, date or quote. If you can't confirm something, leave it out and
  say so in your report.

## Scope: what runs without asking

- Links Ika pastes (usually Instagram reels): add each one completely, ship it, report.
- Fixing data that is wrong or missing on titles already on Explore (credits, photos, findability,
  covers, trailers, press kits), and the periodic refresh below.
- Best of 2026: when a rerun puts titles in `toAdd`, add them in rank order.
- Ask first: catalogue batches (`explore-update.mjs`), more than 3 new titles in one go, a new
  category, anything that needs a new feature or design, and anything costing money (licences,
  paid APIs). Batches are at most 2–3 titles, each complete before the next.

## Sources and keys

- `TMDB_API_KEY` in `.env.local`: run scripts with `node --env-file=.env.local …`. Use TMDB's
  API only, never its website. Free API during the private beta; the commercial licence comes
  before Nia charges, so say "Credits from TMDB" wherever its data shows.
- Wikidata, Wikipedia and Commons APIs: free, credited.
- IMDb refuses automated requests (403). Don't try to get around that. Cross-check against
  Wikipedia and TMDB instead, and tell Ika which facts only IMDb could confirm.
- YouTube: official uploaders only (studio, streamer, festival, major outlet), and only videos
  that allow embedding (oEmbed returns 200).
- Never put keys or passwords in output, commits or URLs.

## Workflows

Run scripts from the project root. Each one writes JSON under `src/features/explore/` or
`scripts/out/`. Check what it wrote; never accept a match without looking.

### A. New film or series
1. `node --env-file=.env.local scripts/find-title-assets.mjs <batch.json>`: poster, trailer, IMDb
   id. Check each by eye. Remakes and same-name titles often match the wrong year.
2. `npx tsx scripts/suggest-tags.mts <batch.json>`, then choose 15–20 tags by hand; write the study note and
   entry (collection, genres, countries, credit, recognition).
3. `node scripts/add-explore-titles.mjs <batch.json> <entries.json> [added day]`.
4. `node --env-file=.env.local scripts/build-explore-credits.mjs`: Wikidata cast and crew, then
   the TMDB fill (`add-tmdb-credits.mjs`), then hand-checked credits (`apply-checked-credits.mjs`).
5. `node scripts/build-explore-timeline-data.mjs` (release dates, palettes),
   `node scripts/measure-explore-covers.mjs` (cover looks),
   `node --env-file=.env.local scripts/build-explore-studios.mjs` and
   `node scripts/build-explore-festivals.mjs`.
6. Press kit, below. Then the checks.

### B. Creator film from a link
Caption credits (people kept apart from companies), a summary in Nia's words, 15–20 tags, a cover,
its true frame shape, the `added` day, an embed check (`scripts/check-instagram-embeds.mjs`),
timeline dates and palette. Hold back anything that won't embed and say why.

### C. Press kit
`node scripts/build-press-kits.mjs <slug…> > scripts/out/press-kit-run.txt` (don't pipe it into
`head`; it stalls). Drafts go to `scripts/out/press-kit-drafts.json` and gaps to
`press-kit-report.txt`. Fill titles with fewer than 2 reviews from edited publications only. Check
by hand: the verdict is our read (Positive / Mixed / Critical); a mix of praise and criticism
where it exists; every video is the right film. Then `node scripts/apply-press-kits.mjs`.

### D. "Searching X finds nothing" (a person or a production)
1. Reproduce with the real code: a throwaway vitest file in `src/features/explore/` with
   `vi.mock("server-only", () => ({}))`, calling `findExploreNames(q)` and
   `rankExplore(q, searchDocs({}, await loadExploreCastCrew()))`. Compare with a name that works.
   Delete the file afterwards.
2. Usually the person isn't in `film-credits.json` / `film-people.json`. Rerun the TMDB step for
   their titles. If TMDB lacks them, add verified credits to `scripts/explore-credits-checked.json`
   (Wikidata id as the key, `sources`, and `tmdb` ids when TMDB lists them under another name),
   then `node scripts/apply-checked-credits.mjs`.
3. Change search code only when the data is present and still doesn't surface, and keep the
   change minimal.
4. Add the person to `INVITED` in `src/features/explore/invited-search.test.ts`.

### E. Refresh (weekly, or when asked)
- `node --env-file=.env.local scripts/build-explore-credits.mjs` (new titles),
  `--all` now and then. `add-tmdb-credits.mjs --again` re-checks thin titles.
- `node --env-file=.env.local scripts/build-best-of-2026.mjs`: rerun the ranking and add new
  `toAdd` titles (workflow A).
- Press kits for titles without one; studios and festivals after any title change.
- Audit: titles with no cast (`filmCredits(slug)` has no "Cast" role), wrong-work matches (TMDB
  or Wikidata names that don't match ours; Go! and The Body were caught this way), missing
  covers or trailers. Report the counts.

## Checks before shipping

- Running a script twice changes nothing the second time.
- No existing credit, name or photo is lost: diff the JSON's rows against `origin/main`.
- Nobody appears twice on a title under two ids; every photo has its credit (Commons author and
  licence, or TMDB).
- Search finds every new person and title (`findExploreNames`, `rankExplore`), and global search
  still works (Explore feeds it; see "Search keeps up" in `CLAUDE.md`).
- `npx tsc --noEmit`, `npm run lint` on the files you changed, `npx vitest run`.
- A browser test on a local dev server, signed in with `TEST_USER_EMAIL` / `TEST_USER_PASSWORD`
  from `.env.local` (read them in the script; never print them). Block image and media requests:
  the Supabase free egress was exceeded. Never use the demo accounts.
- New text people will read goes through `/humanizer`. No em dashes, sentence case.

## Shipping

Other sessions work in this folder, so work on a fresh branch from `origin/main` (a git worktree
under the scratchpad works well; clone `node_modules` with `cp -cR` because Turbopack won't follow
a symlink, and disk space is tight). Stage only your own files and check `git status` right
before committing. Add a line to `CHANGELOG.md`. Update `docs/decisions.md` when a rule or source
changes, and `docs/PRODUCT_ROADMAP.md` when an integration changes. Then follow `CLAUDE.md`'s
Shipping steps: push, open a pull request, wait for "Types, lint and tests", merge only when it
passes, and confirm on https://app.niatechnologies.co. If merging needs Ika's permission, stop
and say so. Never force-push.

## Report (plain English, short)

What went live (titles and people, with links), what you checked, what was held back and why,
what's still missing (no reviews, no trailer, no Wikipedia page, facts only IMDb could confirm),
and anything that needs Ika's decision.
