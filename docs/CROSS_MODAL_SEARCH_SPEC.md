# Cross-modal search and brief-to-project (future build)

Saved 2026-11-15 as a future build; not started. Brought in as an outside spec and checked against
the code the same day; this version uses Nia's real table, column and file names. Before building:
agree it with Ika, plan it as a BUILD_PLAN step, and settle the open questions at the end.

Design (Claude Design canvas "Search by look", 2026-11-15, desktop, five screens):
https://claude.ai/artifact/7B6prb5RNaMKC2YdvvDsqc. Reconcile into Figma before building.

## What it does

One Gemini embedding model (`gemini-embedding-2`, cut to 768 numbers) turns
words, posters and stills, and briefs (PDF or image) into points in one space, stored in Supabase
with `pgvector`. Things that look or feel alike sit close together, so:

1. **Explore search by mood or picture.** "Moody 35mm night exterior", or drop or paste a still.
2. **Better "You may also like"** on a title page, matched by look and feel, not only shared tags.
3. **Brief to project.** A file tagged Brief (or pasted brief text) proposes a workflow and Explore
   references. The producer applies, changes or dismisses; nothing is added without Apply.

## What exists today (the facts the build must fit)

- **Explore is not in the database.** `explore_titles` is only in
  `20261030000000_explore_made_in_africa.sql`, which hasn't been run. Explore reads
  `src/features/explore/made-in-africa.json` (343 titles) plus creator films (`creator-…` slugs) and
  press-kit films (`film-<id>`). Everything that points at an Explore item stores its **slug**;
  `exploreItem(slug)` in `src/features/explore/items.ts` turns a slug into a card.
- **Explore title fields:** `year` (not `release_year`), `credit` (director or creator line), no
  poster column (`coverFor(slug)` / `titleCover(slug)` in `made-in-africa.ts`), no palette column
  (`src/features/explore/palettes.json`, keyed by slug: `dominant`, `swatches[].hex`,
  `temperature`), no category column (`Entry.category`), tags from `tagsFor(slug)`
  (`tag-data.ts`, `cover-looks.json`).
- **Templates are not in the database.** They live in `src/data/templates.manifest.json`, keyed by
  `code` (`'D01'`, `'G14'`), with `slug`, `name`, `kind` (`'workflow' | 'document'`), `status`; the
  working ones are `catalog` (`src/features/templates/catalog.ts`). The database calls this key
  `template_code` (≤ 10 characters).
- **Workflows** are `WORKFLOWS` in `src/features/workflows/workflows.ts`: 12, keyed by `id`
  (`'brand-campaign'`), with `name`, `does`, `productionType`, `templates: string[]`.
- **Project code** is in `src/components/projects/` (`project-form.tsx`, `project-files.tsx`,
  `new-project-dialog.tsx`), `src/lib/projects.ts`, `src/lib/projects-data.ts`; pages in
  `src/app/(app)/projects/new` and `projects/[id]/references`. There is no `src/features/projects`.
- **`project_files`:** `tag` is lowercase `'brief'` (also `reference`, `raw`, `wip`, `final`);
  `mime`, `size` (bytes, max 52428800), `kind` (`image | document | audio | video`), `name`,
  `path` in the `project-files` bucket. Documents are tagged `brief` automatically, images
  `reference` (`AUTO_TAG`), so an image brief needs its tag changed.
- **`project_references`:** an Explore reference is `kind = 'explore'`, `title_slug = <slug>`; a
  unique index stops the same reference twice, so "Add all" is safe to repeat.
- **Title page** is `/explore/title/[slug]` (`src/components/explore/title-view.tsx`), not a pop-up.
  It shows no palette. It already has "You may also like" (`similarItems()` in `match.ts`).
- **Search:** `/explore` has no search bar. Explore search is the navbar's global search
  (`global-search.tsx` + `features/explore/search-index.ts`) and `SearchField` on Explore all
  (`made-in-africa-all.tsx`) and Creators (`creators-all.tsx`).
- **Packages:** `zod` 4 is installed; `@google/genai` isn't. Scripts are `.mjs`, run with
  `node --env-file=.env.local`.

## Database

One migration, `supabase/migrations/20261118000000_cross_modal_embeddings.sql` (it must sort after
`20261117000000_portfolios_signed_out.sql`):

```sql
create extension if not exists vector with schema extensions;

create table if not exists public.embeddings (
  kind text not null check (kind in ('explore', 'template', 'workflow')),
  ref text not null check (char_length(ref) between 1 and 120),  -- Explore slug, template code or workflow id
  embedding extensions.vector(768) not null,
  model text not null default 'gemini-embedding-2',
  source_hash text,                                              -- skip unchanged items on re-runs
  updated_at timestamptz not null default now(),
  primary key (kind, ref)
);
```

- RLS on; signed-in people may read; writes only with the service key (the backfill script).
  `revoke all on public.embeddings from anon`, as for the portfolio tables.
- Three functions returning `(kind, ref, similarity)`; the app builds cards and names from code:
  - `match_explore(query_embedding, match_threshold default 0.52, match_count default 24)`
  - `match_similar_explore(source_slug text, match_count default 10)` (a row shows ten, `ROW_MAX`)
  - `match_templates(query_embedding, match_threshold default 0.50, match_count default 4)`
- Each function: `security invoker`, `set search_path = ''`, `revoke execute … from public, anon`,
  `grant execute … to authenticated` (the pattern in `20261110000000_explore_open.sql`).
- At about 550 rows a full scan is quick; an HNSW index is optional.

## Server side

- `GEMINI_API_KEY` in `.env.local` and Vercel only, never `NEXT_PUBLIC_`.
- `src/lib/ai/embeddings.ts`: `embedText(text)` and `embedMultimodal({ buffer, mimeType,
  contextText })`. Put the picture and its words in **one** content with two parts
  (`content: { parts: [...] }`): Gemini's docs (checked 2026-11-19) say parts in one content give
  one combined embedding, separate contents give one each. REST: `POST
  v1beta/models/gemini-embedding-2:embedContent` (or `:batchEmbedContents`), header
  `x-goog-api-key`, parts `{ inline_data: { mime_type, data } }`, `output_dimensionality: 768`.
  Gemini scales cut-down embeddings itself (no normalising needed). There's no `task_type` for this
  model; a text-only query can carry the task in its words, but the words beside a picture must not.
- Pictures: Gemini takes **PNG and JPEG only** (up to 6 per request, 8,192 tokens in all), so a
  WebP still is turned into a JPEG on the server (`sharp`) before it's sent. About $0.00012 a
  picture and $0.20 per million words' tokens (half that through the Batch API); free on the free tier.
- Server actions check inputs with Zod (`src/lib/schemas.ts`): text `z.string().trim().min(1).max(500)`;
  types `image/jpeg | image/png | image/webp | application/pdf`.
- Size: a dropped still up to 8 MB needs the server-action body limit raised in `next.config`
  (check `node_modules/next/dist/docs/`). Briefs up to 50 MB go through Storage, not the action
  body; PDFs over about 20 MB can't go to Gemini in one request (first pages only, or Gemini's
  file upload).
- A limit per person (about 30 searches a minute). No rate limiter exists yet; the nearest pattern
  is `explore_code_attempts`.

## Screens (desktop first, theme tokens only)

- **Explore search.** Ika picks where the picture drop lives (global search, Explore all's
  `SearchField`, or both). Drop or paste a still; a small thumbnail (`size-6`) with a clear button
  sits in the field. Title or credit matches rank first, then look-alikes. A semantic-only result
  may carry a quiet `text-micro` note ("Similar look" / "Similar mood"), if Ika wants one.
- **"You may also like"** on the title page keeps its place and look; its ranking blends the
  embedding match with `similarItems()`. No second row (one way to do each thing).
- **Brief to project.** New Project: files upload only after the project is created
  (`project-form.tsx`), so a proposal before Create means sending the brief first. The proposal is
  Nia's ProposalCard (Apply / Modify / Dismiss, "AI draft" marker): one workflow and up to four
  Explore references, each can be unticked.
- **References tab.** When a Brief is uploaded to a project, a dismissible note: "4 references
  matched from {file name}" with Add all, Review and Dismiss. One blue button at most per screen.

## Backfill

`scripts/backfill-embeddings.mjs` (no `tsx`): every Explore item with a cover (cover or still plus
title, credit, year, type, genres, tags, palette hexes, synopsis or study note), every template in
`catalog`, every workflow in `WORKFLOWS`. Batches of 10, a pause between batches, skips items whose
`source_hash` hasn't changed. Rerun it whenever Explore gains titles, with the press-kit and
credits scripts.

## Checks when built

- Two accounts: signed-out gets nothing from `embeddings` or the functions; signed-in reads only.
- Headless Chrome at 1440×900: a mood search returns ranked results; a dropped still shows its
  thumbnail and look-alikes; the title page's row loads without a jump; a brief on New Project
  shows a proposal that Dismiss clears and Apply adds.
- Global search updated in the same change; `docs/PRODUCT_ROADMAP.md` (tech stack: Gemini,
  pgvector; status); `UPDATES` when it goes live.

## Open questions for Ika

1. Where the picture search lives (global search, Explore all, or both).
2. Whether results show a "Similar look" note at all (few words).
3. ~~The "AI draft" marker's colour.~~ Settled 2026-11-18: a Nia Blue tint chip (`meeting-changes.tsx`).
4. Timing: this is Copilot work (Milestone 5); BUILD_PLAN has earlier steps open.
5. Cost and privacy: briefs are sent to Google; say so in the privacy policy (B19).
