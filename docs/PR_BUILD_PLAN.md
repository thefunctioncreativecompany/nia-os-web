# NiaPR — build plan

Instructions for Claude Code. The step list for the PR surface, broken down from the "NiaPR —
rebuild plan" doc (https://claude.ai/artifact/Cgibo7qn3VQbGGsoTvEkoj) and the planning board
(https://claude.ai/artifact/S9LCyxPFj7aBqeYqLd2Rcg). BUILD_PLAN.md's "How to work", Design check and
Standard checks apply to every step here, unchanged. Ika is new to coding: explain simply, one step
at a time, plan first and wait for his OK.

Start a session with: **"Read CLAUDE.md and docs/PR_BUILD_PLAN.md and tell me the next unchecked PR
step."**

## Rules that matter most for PR

- **The directory is licensed.** Talia Howard's rows (`source_id` `daily-reposition` and `sheeets`)
  are read-only, never exported (decision D11), never copied into the repo. Her CSVs stay in
  `~/Downloads` and are read by scripts only; reports name rows by ID, never by email address.
- **Two layers** (D3): directory rows have `workspace_id` null; a workspace's saves, statuses, notes,
  lists and outreach live in its own private rows. One team never sees or overwrites another's.
- **AI drafts, a person sends** (D5). Nothing goes out by itself.
- Every OS design rule applies: theme tokens, Geist, sentence case (names stored in capitals are
  shown through `eventTitle`), one blue button per screen, rows of at most ten (`ROW_MAX`) with
  `ViewAll` for the rest, few words.

## Where things stand (2026-12-02)

- Live: `/pr/contacts`, `/pr/events`, `/pr/press-kits`, `/pr/leads` in Explore's layout (pull request
  23) and the PR tab in the navbar for people with access (pull request 22).
- Directory: 1,096 organizations, 693 contacts, 649 events, 54 story leads after the Dec 1–2 update.
  The seed script's merging rule was fixed the same day (it had merged different events on one
  day); re-running it brings events to 671.

## Current focus (Ika, 2026-12-02): events and contacts

1. **P1.7** Load the Dec 1–2 database update.
2. **P1.5 + P1.6** Events in Explore's layout: poster rows, the gallery, posters in private storage.
3. **P1.8** Flagged rows, Talia's team.
4. **P3.2** Event pages.
5. **P2.1** Saves, status and notes on contacts.
6. **P2.2** Your own contacts.

Everything else waits until Ika says so.

---

## Step P1 — Directory: finish and close out

- [x] **P1.7 Load the Dec 1–2 database update.** Done 2026-12-02 (checked in Supabase). The first
  write stopped at the Miami events (a 172-character price note); the script now trims price notes to
  120, reads the new files' column names, and only merges two rows of one list when their names match.
- [ ] **P1.5 + P1.6 Events like Explore, posters in private storage.** Built 2026-12-02; tick once
  the checks pass on the live site.
  - **Poster rows** (`event-posters.tsx`) on the plain upcoming view: New this week, each umbrella
    (Miami Art Week, whose View all opens its own list), More events. Ten a row, View all for the
    rest, each card at its poster's true shape; a card opens the event's own page.
  - **Gallery** (`events-browser.tsx`, the default; List keeps the compact rows): every event month
    by month in Explore's justified rows. An event with a poster shows it; one without gets a
    typographic card on Explore's grain gradients. A card opens the event in the right-hand panel
    (when, where, cost, deadlines, about, talent, contacts, event page); an umbrella opens its events.
  - **Storage**: `20261202000000_pr_event_posters.sql` adds the poster to `pr_events` and a private
    bucket `pr-posters`; a poster opens only for someone who can see its event.
    `scripts/attach-pr-posters.mjs` uploads the 139 posters and matches them to events (all 139
    matched by name in testing).
  - **Checks**: someone without directory access can't open a poster by its link; phone width;
    dark mode; the panel's Escape and Expand; View all on each row.
  - Still to reconcile into Figma: the poster rows and the gallery cards.
- [ ] **P1.8 Close out P1.** Review the 8 flagged contacts (650, 690, 691, 443, 205, 280, 424, 427)
  with Talia; grant Talia's team (`--grant=<emails>`, only the emails she gives); plan the licence
  handover.

## Step P2 — Your own work on contacts

- [ ] **P2.1 Relationships.** Save a contact or organization, set a status (to pitch, pitched,
  replied, booked, not now), add notes, in the workspace's own `pr_relationships` rows. Check with
  two accounts that neither sees the other's.
- [ ] **P2.2 Own contacts and organizations.** Add, edit, soft delete; shown beside directory rows
  with a quiet "Yours" marker.
- [ ] P2.3 ★ Access by application and four roles · P2.4 Follow-ups on Home's schedule · P2.5 ★
  Today · P2.6 Pitch one contact (AI draft, sent from the person's own mail app). Parked.

## Step P3 — Pipeline and intelligence

- [ ] **P3.2 Event pages.** `/pr/events/[id]` (what the panel shows, plus past editions and who
  handled them) and `/pr/events/series/[id]`; a workspace's plan for an event (interested, RSVP sent,
  attending, attended).
- [ ] P3.1 ★ Pipeline · P3.3 ★ Year ahead · P3.4 ★ Brand signals · P3.5 ★ Brand profile. Parked.
- [ ] **P3.6 Awards and festivals calendar** (Ika, 2026-12-14, saved for later; inspired by
  imdb.com/event/all). The big award shows and festivals as dated events in their own group on
  Events, marked as loaded by Nia so they stay apart from what members share (TP1). Keep it short
  (about 30–60 events a PR team plans around). Ika to choose the scope: major awards only, festivals
  too, African festivals and awards as well. Never copy from IMDb (its terms forbid it; decisions.md
  2026-10): dates and names from Wikidata and each event's own site, with a link out to its IMDb page.
  Pairs with P3.3 Year ahead. Check against Talia's feedback before building.

## Step P4 — Campaigns, pitches and coverage (parked)

P4.1 Media lists · P4.2 ★ Campaigns · P4.3 ★ Pitch editor · P4.4 Gmail sending (start Google's
app review early; it takes weeks) · P4.5 Coverage and press kit.

## Step P5 — Move off Base44 and the MVP gate (parked)

P5.1 Import from Excel or CSV · P5.2 Base44 migration · P5.3 Four weeks with the pilot team.

---

## Step P6 — Clients, press releases and interview requests (added 2026-12-02)

Designed on the planning board ("New features: how they fit into PR"), after 117 Entertainment
Group's Releases page (117group.com/releases) and interview request form
(connect.117group.com/interview-request). **Clients are the centre**; releases and interview requests
connect through them, and both lead to coverage and the client's press kit.

**Decided (Ika, 2026-12-02): the browsing side comes first.** Journalists, creators and publicists
browse releases and add them to their projects, the way Explore's titles go into projects (save to a
project, link never copy). The publishing side for agencies follows.

**Still open** (left unanswered on purpose; ask before the step that needs it): whether release pages
and the request form are public without a Nia sign-in; whether a client approves a release before it
goes out; the build order (proposed: Clients → Releases → Interview requests).

- [ ] **P6.1 ★ Clients.** The roster and a client page: profile, **team** (who manages who: manager,
  publicist, agent, label, booking, business manager; people with a role, like a project's cast &
  crew, reusing `people`), **work** (albums, singles, videos, films, tours; built on Projects),
  **news and press** (coverage, by link), releases and interview requests. Extends the rebuild
  plan's `pr_clients` (section 3, group G) rather than adding a second one.
- [ ] **P6.2 ★ Press releases library.** Browse like Explore: rows (new this week, by client, by
  kind: music, film & TV, brand), Explore all's canvas, a release page (headline, date, client,
  artwork, summary, links, press assets). **Add to a project** as on Explore. Releases come from
  agencies, firms and independent publicists on Nia.
- [ ] **P6.3 Publishing releases.** A release starts from a client's work: draft, approval if
  decided, publish, a link to share.
- [ ] **P6.4 ★ Interview requests.** A form per agency with 117 Connect's fields: artist (from the
  agency's clients), outlet, contact name, email, phone, distribution (print/online, podcast, TV,
  radio, streaming, other), reach, website and social links, suggested dates and times, time
  needed, run date, deadline, what it's in support of (a release or a piece of work), address,
  backup, virtual call-in link, notes. Requests land in Today and on the client's page, routed to
  that client's publicist; confirmed ones go on the schedule; when it runs it becomes coverage.
