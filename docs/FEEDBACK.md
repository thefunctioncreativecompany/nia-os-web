# Nia master list

**Updated 2026-12-02.** The one place for what's shipped, what's open, feedback and future features.
Each item runs as its own fix, one at a time (below). Elsewhere, and kept there:

- Why each decision was made: [decisions.md](decisions.md).
- Milestone checklist and what's next: CLAUDE.md → Progress, and [BUILD_PLAN.md](../BUILD_PLAN.md).
- Step-by-step build guides: NAVBAR_BUILD.md, TEMPLATES_BUILD.md, TEMPLATE_ENGINE.md (the Explore timeline
  spec was pasted in chat on 2026-11-01 and isn't in the repo).
- Weekly notes and side projects: [progress-log.md](progress-log.md).

Status: ⬜ logged, not started · 🔍 being studied · 🔄 in progress · ✅ done · ⏸ waiting on Ika.

## How each fix runs

1. Restate the fix in plain English, say what changes and why, and list any SQL or dashboard step for Ika.
2. Design first where it's new (Claude Design, then Figma), then build from `src/components` and the theme.
3. Check: desktop and phone width, refresh, two test accounts where data is involved, no console errors.
4. Ika runs any SQL or Supabase dashboard step.
5. Commit, push, check the live site, update this list (and BUILD_PLAN.md if it maps to a step).

---

## 00000000000. Logged 2026-12-15: Ika, Made on Nia review and AI on people's own accounts

| # | What | Found | Status |
|---|------|-------|--------|
| MN1 | Owners edit a project while it's in review | The project page was always live; only the press and video links were locked while waiting | ✅ Edit while in review (2026-12-15) |
| MN2 | Final assets and references: first 12 on the Made on Nia page, View all opens the full gallery | Both were a sideways row of 10 | ✅ Even 3:4 grids, gallery pages (2026-12-15) |
| MN3 | AI suggests production notes for Explore from the project's meetings and documents | Meetings already use Claude for suggestions (`features/meetings/propose.ts`) | ⬜ After AI1 |
| MN4 | "Where do reviewers review?": a clear workflow | Reviewers weren't told, and nothing linked to /explore/review | ✅ Notification, Review in the profile menu, decide on the page (2026-12-15) |
| AI1 | "For AI features, users can connect their own LLM accounts so they use their own credits; Nia just simplifies the workflow/integration" | Every AI call uses Nia's own `ANTHROPIC_API_KEY` today (Meetings) | ✅ Built 2026-12-15: Settings → Integrations, the workspace connects a Claude, OpenAI or Gemini API key; Meetings suggestions run on it, and ask to connect first (`20261221000000_ai_connections.sql`) |
| AG1 | An agent setup guide for Nia, like Notion's (developers.notion.com/prompts/setup): "build a similar setup and documentation for Nia after we've built and tested the product" | Notion's page is written for an AI agent to read: connect the MCP, paste short custom instructions, a daily check, approval before any change, a version number and changelog | ⬜ Later, once the product is built and tested. Needs a Nia MCP server (projects, call sheets, schedule) first |

---

## 0000000000. Logged 2026-12-14: Ika, a picker for Nia's voices, avatars and agents

| # | What | Found | Status |
|---|------|-------|--------|
| VA1 | **beUI's Cylinder Carousel** (https://beui.dev/components/motion/cylinder-carousel, MIT): items on the inside of a cylinder, dragged, scrolled or arrowed round, snapping to each. Ika: "leave for a future update when we add voice/avatars/agents to Nia, where Nia can pick one" | Nothing in Nia picks a voice, avatar or agent yet (ElevenLabs is installed for demo films only). Its preview uses `@paper-design/shaders-react` shader backgrounds, which Nia doesn't have; it would come in with the shadcn command, then follow the motion rules (no auto-rotate loop, reduced motion) | ⬜ Later: when voice, avatars or agents arrive, as the place to choose one |

---

## 000000000. Logged 2026-12-02: Talia, NiaPR events

| # | What | Found | Status |
|---|------|-------|--------|
| TP1 | **NiaPR shouldn't feel like a platform that tells people about events.** Talia: "I don't want it to seem like the platform is meant to inform them of events. I wanted it to be similar to the idea of our group chats that we are sharing and pooling information together as an exclusive group of professionals." | The events directory as built (P1.6, PR #25: posters, a gallery, "New this week") presents events Nia has collected and shows them to members, which reads as a listings service. Talia wants members to be the source: an exclusive group sharing and pooling what they know, as in the group chats | ⬜ To study with Ika and Talia: who adds and shares events (members, credited to them), how sharing shows up (who shared it, member notes), and what the directory's wording and "New this week" should say so it reads as the group's pool |
| TP2 | **Live traffic at events, in real time.** Talia: members "sometimes really want live updates of traffic at the events in real time." | Nothing in NiaPR covers what's happening at an event while it runs (arrivals, queues, getting there). In the group chats this is members posting from the door. Fits TP1: updates come from members who are there | ⬜ To study: what "traffic" means to them (road traffic getting there, crowd and queue at the door, or both), and whether it's members' live posts on the event, kept only for the night |
| TP3 | **Outside referrals: hotel concierges, planes, boats and the like.** Talia: these get exchanged "because those services go hand-in-hand with our clients." | The directory has events and organisations but no place for the trusted services members pass to each other for clients. Fits TP1: shared and vouched for by members, not listed by Nia | ⬜ To study: a members' referrals list (service, who recommends it, contact), and who can see it |
| TP4 | **Which brands or events are giving away goodie bags.** Talia: they "specifically like to know" this. | Events don't record giveaways. Could be a simple marker on an event or brand that members add | ⬜ To study: a "Goodie bags" marker on events, added by members, plus a way to find events that have one |
| TP5 | **Awards and festivals on Events** (Ika, 2026-12-14, from imdb.com/event/all). | IMDb's list can't be copied (its terms). Loading lots of events also pulls against TP1 | ⏸ Saved for later as P3.6 in docs/PR_BUILD_PLAN.md: a short Nia-loaded group from Wikidata and official sites, linking out to IMDb; scope still to choose |

## 00000000. Logged 2026-11-28: Ika, profile pictures and Google sign-in

| # | What | Found | Status |
|---|------|-------|--------|
| PB1 | **Profile pictures broken on the login screen and missing in Cast & crew.** | Google account photos weren't on the list of picture sources Nia allows, and 23 of 49 profiles use one, so those showed broken. "Continue as" saved only the Google photo (never one uploaded to Nia). Profiles are private to their owner, so the crew directory's photo lookup always came back empty; the project page's Crew & talent row never asked for photos | ✅ 2026-11-28: Google photos allowed (`next.config.ts`); "Continue as" keeps the Nia profile photo; crew photos through `crew_photos` (`20261129000000_crew_photos.sql`, run 2026-11-28: the photo only, for people in a crew list you can see) in the directory and the project row. Tested with two accounts (photo returned only once linked; signed-out and unlinked get nothing) |
| PB2 | **Continue with Google signed into the account already signed in.** | The button never asked Google for its account chooser, so Google reused the browser's Google account ("Add another account", or a second person on the same computer) | ✅ 2026-11-28: Google's "Choose an account" screen every time (`prompt=select_account`). To check live with a second Google account |
| PB3 | **The same title twice on a person's page** (Anya Taylor-Joy: The Queen's Gambit, "Films 2"). | Eight titles have credits both as an older press-kit film (`film-…`) and as a full Explore title (The Queen's Gambit, Oppenheimer, Avatar: The Way of Water, Michael, The Odyssey, Obsession, Heart of the Hunter, The Polygamist), and person pages counted both: 96 people showed a title twice, and some reached the By cast & crew row on double counts | ✅ 2026-11-28: person pages, Worked with and By cast & crew count each title once, the full title winning as in search (`people-index.ts`). Checked: no one lists a title twice (was 96) |

## 0000000. Logged 2026-11-27: Youvanni's interview, Jacqueline's idea

Nothing here is built. Sources: Ika's user research call with Youvanni (2026-11-23, notes) and a
message from Jacqueline, a photographer in NYC. Youvanni's next steps: put production checklists
and reminders on the roadmap, and look into expenses and reimbursements.

### A. Youvanni: money and information on set

What Youvanni described: crew regularly pay for production costs themselves and wait 30 to 90
days to be paid back, even for small things (Ubers, last-minute supplies). There aren't enough
production cards on set, so the default becomes "I'll reimburse you". The real problem is the
costs nobody planned (a run to Party City for hairspray): they never appear on the budget sheet
but always happen. "Personal money should never fund someone else's shoot." On set, experienced
producers sometimes keep the run of show, quote sheet and task list to themselves, so assistants
work without them, and offering help can read as overstepping.

| # | What | Today | Implications | Size |
|---|------|-------|--------------|------|
| FB23 | **Expenses and reimbursements**: crew log what they paid for (what, how much, a photo of the receipt), the producer approves it, and both see when it's paid back; unplanned costs show against the budget | Production Budget and Invoice (with Mark paid) templates; nothing per person or per receipt | A project's expenses list: who paid, receipt photo (Storage), approved, paid back, a total against the budget's miscellaneous line. Nia records money, it doesn't move it (no payments in Nia yet; paying people out is a separate, regulated step). Needs a table and storage rules (migration), and who can approve (B14, permissions by role). Study first: how productions handle petty cash and floats today | L 🔍 |
| FB24 | **Checklists by role, with recommended practice**: each role gets what to have, what to do and when; "here's what we recommend", not rules | Workflows (12) list the documents for a goal; key milestones have assignees; nothing per crew role | A checklist per role (producer, PA, stylist, photographer…) that a project can add and edit, from a starting set Nia recommends. The starting sets must come from working crew, never invented: Ika gathers them from testers. Fits Milestone 4 (shoot days) and B3 (workflows) | M–L |
| FB25 | **Reminders tied to the shoot's timeline**: "Shoot starts now, here's your checklist" | Desktop notifications while Nia is open (D6 step 1); with Nia closed built, waiting on Ika (D6); no shoot days yet | Needs shoot days with times (Milestone 4) and FB24's checklists; reminders go out through D6 (and D4 on phones). Each person chooses which reminders they get | M |
| FB26 | **Everyone on the shoot sees the plan**: the run of show, quote sheet and task list reach assistants without relying on the producer to pass them on | Share by email or link; key milestones with assignees (PR2); crew without Nia accounts can't see their tasks | What each role sees by default (B14), crew joining by username (B15) and a crew view of the shoot day (Milestone 4's Shoot Day screen). Product point: when the plan lives in Nia, asking for it isn't overstepping | M |

### B. Jacqueline: a nudge to keep going

> "this just gave me the idea that with nia you should have a feature that reminds you to keep
> editing (if you're building a project) on a front banner when u open ur phone. i started making
> this blog on cap cut and almost forgot about ut and the only reason i keep going back is because
> i see the banner on the front of my phone" (Jacqueline, NYC photographer)

| # | What | Today | Implications | Size |
|---|------|-------|--------------|------|
| FB27 | **A reminder to pick a project back up**, on the phone's lock screen | Desktop notifications (D6); phones not started (D4) | An opt-in "pick up where you left off" notice for a project with open work that hasn't been touched in a while, with how often set by the person (calm, never daily by default). On iPhone, web notifications need Nia added to the Home Screen first (D4). Ties to FB25 (same notices) | M |

**Jacqueline's test project, Fruit Stand** ("the fruit of your labor"), kept as a real test case
for the photographer workflow (Plan a client photoshoot):

- Shots: side-profile headshot with a knit bag and fruit ("did u bring ur mesh bag?"); a bitten
  apple in hand, angled down to the ground; picking out fruit.
- Goal: 10 very different pictures, one grid of all of them, and two slides of a split image.
- Edit: vintage (she first wrote "soft and almost dreamy", then changed it).

Worth checking with it: the shot list holds the prop note (the mesh bag reminder is FB24 and FB25
in miniature), and the deliverables (a grid and split-image slides) have somewhere to live.

## 000000. Logged 2026-11-25: UI review of the live site

Headless Chrome on app.niatechnologies.co, test account 2: 12 screens (Home, Projects, a project's
Overview and References, Cast & crew, Documents, Templates, a template, Explore, an Explore title,
Settings, Plans) on desktop, desktop dark and phone, 36 views. Fine: no console errors, every page
under 3.1s (most under 2s), no sideways scroll on phones, Geist only, no all-caps, every page title
at the standard (28px semibold), at most one blue button per screen and always on the main action
(Share project, Add person, Save to project, Add to project, Save name). Re-checked the 2026-11-12
list below (UX4, UX13, UX15–UX17 updated).

| # | What | Status |
|---|------|--------|
| UX22 | Project cards say "Edited nov 14": the month in lower case (Home's Recent projects, Projects) | ⬜ |
| UX23 | Template field labels still in Title Case (Notice Metadata, Production Company, Type of Production, Dates / Times, Parking Restrictions…), in the editor and its PDF; left from UX8 for a templates pass | ⬜ |
| UX24 | The round Explore all button (bottom left, desktop) covers page content, e.g. a project's Notes heading; with Feedback bottom right (UX3), two floating buttons on every page | ⬜ |
| UX25 | References: the always-open upload and link bar is about 200px tall and pushes the gallery below the first screen on a laptop; a slimmer bar (one line, drop anywhere on the gallery) keeps it open without taking the screen | ⬜ |
| UX26 | A project's "Final assets · 1" uses the old heading look (bold, smaller) beside the standard section headings (Details, Notes) | ⬜ |

## 00000. Logged 2026-11-24: Ika, project page (references, key milestones)

Decided 2026-11-24 (Ika): **Ika designs first** in Claude Design (reference folders, the
full-screen reference viewer, the full-screen key milestones view), then they're built from her
designs; **PR2 first**, then PR1 and PR3. Pinterest boards and YouTube playlists: **bring the
pictures in** (not just a link). That needs Pinterest's developer access (an app, reviewed by
Pinterest) and each person connecting their own Pinterest account; Pinterest's API is built
around the connected person's own boards; whether someone else's public board can come in is to
be checked when the access is set up.
YouTube playlists bring in each video's thumbnail and link.

| # | What | Found | Status |
|---|------|-------|--------|
| PR1 | **References as collections.** Teams sort references into named folders instead of one endless gallery; smaller tiles in the full gallery; full-screen view with next/previous and the reference's details | References tab = Files (tags, not folders; stills in 2–3 columns) + Inspiration (Explore titles and Instagram posts, `project_references`). The stills viewer has arrow keys only (no buttons, no details) and covers uploaded stills, not Explore or Instagram references. `collections` exists but is each person's saved Explore titles, not a project's. Needs a project folders table and a folder on each file and reference (migration) | ✅ 2026-11-25: one References section on the References tab (uploaded reference pictures, Explore titles and Instagram posts in one grid, 8 to a row on computers), folders across the top (make, rename, reorder, remove; removing sends its references to Unsorted), Select + Move to or drag a tile onto a folder, drag tiles to reorder, a full-screen viewer (previous/next, who added it and when, folder, note, links). `project-references.tsx`, `20261126000000_reference_folders.sql` (run). Search shows a reference's folder. Built from existing pieces, not yet in Figma |
| PR2 | **Key milestones: who's responsible, more detail, reorder.** Assignee next to the date; a crew name in the text assigns it to that person automatically; department, priority and stage in a full-screen view; drag to reorder | `project_milestones` has kind, title, date, done and an unused `position`; no assignee, department, priority or stage (migration). Crew names to match against: the project's cast & crew (`cast_crew`, `people`) | ✅ 2026-11-25: assignee next to the date on Overview; a crew name in the words assigns it (token, ×, "Which Maya?", Undo; first names only when capitalised; fills in their department); View all opens the full view (Overdue / This week / Later / No date, columns for assignee, department, stage, priority, filters, details panel that saves as it changes, drag or Move up/down within a group). `milestones-full.tsx`, `milestone-add-line.tsx`, `features/milestones/rules.ts` (+ 8 tests). Built from existing pieces; the Figma draft has frames 1–3 |
| PR3 | **Link references from YouTube, Vimeo and Pinterest** (Instagram already works): link a collection, or bring its images into the project's references | Instagram posts read one post at a time (cover copied into the project). YouTube (videos and playlists) and Vimeo give a title and thumbnail for any public link. Pinterest pins can be read one at a time; reading a whole board officially needs the board owner to connect their Pinterest account, and copying a board's pictures in bulk raises Pinterest's terms and Explore's "link, never copy" rule. Instagram's saved collections are private to their owner | 🔍 |
| PR4 | **References don't play like they did** (Ika, 2026-11-25: "it's not playing/showing the content as it previously did"). Since PR1 the References grid opens every reference in one picture viewer: Instagram posts and Explore titles show only their still, where before an Instagram post opened its own page with Instagram's player and an Explore title its page | ✅ 2026-11-25: tiles keep their real shape (fitted, not cropped), a ▶ on anything that plays, Instagram posts show their kind of film and who made it; the viewer plays Instagram posts (Instagram's player), Explore trailers, uploaded video and sound |
| PR5 | **File management that feels familiar** (Ika, 2026-11-25: selecting images to move or group "is clunky"; "learn shortcuts from Mac/Windows Finder/File Explorer and Adobe Bridge"). Today: a Select button, then a tap on each tile; no Shift or ⌘/Ctrl click, no drag-select, no keyboard | ✅ 2026-11-25 in References (one click still opens, Ika): ⌘/Ctrl-click, Shift-click, drag a box, the circle on a tile; a click adds once something's selected; ⌘A, Esc, arrows (Shift extends), Space opens and closes (Quick Look), ⌘⇧N / Ctrl+Shift+N new folder with the selection, ⌘⌫ / Delete removes (asks first); a selected tile drags the whole selection onto a folder; phones keep Select. Next: the same in Files |
| PR6 | **References: your feedback on the live version** (Ika, 2026-11-25): keep the upload and link bar open and remove the Files upload further down; show all visual content at its own ratio, the layout adapting; GIFs autoplaying is great; a reference opened from Overview should open that reference, not the gallery | ✅ 2026-11-25: bar always open, Files upload removed (uploads through References or Documents); References in even rows that fill the width, each tile at its picture's shape (no masonry); Overview's and templates' reference cards at their own shape; Overview opens the picture in the viewer (?ref=), Explore titles and Instagram posts open their own pages; arrow keys step to the nearest tile above or below |
| PR7 | **One References gallery; folder menus; reordering** (Ika, 2026-11-25): the Files filter becomes an Explore-style dropdown next to the folder pills; a folder's options on right-click; dragging to reorder shows a line where the tiles land, not an outline | ✅ 2026-11-25: Files merged into the References grid behind "Type: References ▾" (References, Raw files, Work in progress, Briefs & paperwork, Everything); uploads take the type in view; Tag as… on the selection bar and Tag in the viewer; Archive under the gallery; right-click (long press, menu key) on a folder for Rename / Move / Remove; a Nia Blue line in the gap where dragged tiles land, several at once |

## 0000. Logged 2026-11-21: Ika, uploads, editable briefs, formatting

Decided 2026-11-21 (Ika): a document uploaded from the Documents tab shows in **both places**, a
card in Documents and in Files → Briefs & paperwork; uploads and editable briefs **don't count**
toward the free plan's 5 documents. Order: UB1 first (ships alone), then UB2 with UB3's formatting;
UB3 also goes into CLAUDE.md as a standing rule.

| # | What | Found | Status |
|---|------|-------|--------|
| UB1 | **Uploaded documents are hard to find after upload.** | Documents tab → Add document → Upload from your computer saved the file to `project_files` tagged `brief` (`add-document-dialog.tsx`), so it appeared only on the References tab under Files → Briefs & paperwork, not in the Documents list it was uploaded from; the toast didn't say where | ✅ 2026-11-21: every document tagged Brief & paperwork is also a card in Documents (open, download, archive), newest first with the template documents; the tab counts them; the pop-up closes on upload ("Added to Documents"); the header reads "N of 5 templates". Tested on localhost, desktop and phone width (PDF + Word, then archived) |
| UB2 | **Briefs editable on the platform, like meeting notes.** | Meeting notes already read Word, PDF, text and Markdown into formatted text (`features/meetings/read-file.ts`) and open in the always-editable document editor with headings (`RichTextEditor` `variant="document"`, autosave). An uploaded brief today is only a stored file (download or preview) | ⬜ next |
| UB3 | **Text and content formatting is vital to the experience** (Ika: "VITAL"). | Standing rule: anything people read or write keeps its formatting (headings, bold, italics, lists, links, tables) from upload through editing, preview and export. Known gaps: tables in uploaded Word files become "a · b · c" lines (`htmlToMarkdown`), pictures are dropped, the editor has no tables | ⬜ with UB2 |

## 000. Logged 2026-11-18: Ika, more visual life where it helps, calm where people work

Explore is for inspiration, so it can be richer; Home, Projects and Templates stay calm so people
keep their flow, and their visual interest comes from the user's own work.

- **VE1. Covers settle in.** Built 2026-11-18, smoothed 2026-11-19 (Ika: "very jerky"): each
  cover waits slightly enlarged and eases into its frame once its picture is ready (Explore 600ms
  glide, project cards 400ms ease-out; once; reduced motion shows it still). Explore's rows and
  galleries, Explore all (the view you arrive at, not tiles panned to later) and project cards on
  Home and Projects (`SettleImage`).
- **VE2. Trailer on hover in Explore's rows.** Built 2026-11-19 (Ika: the poster turns into the
  wide trailer, the other covers moving aside; then "poor execution: refine the open/close, sound
  should play, only one open at a time"). Resting on a poster for about half a second opens it
  into a 16:9 frame at the same height (the trailer's still fades in, then YouTube's player),
  with sound where the browser allows it, else muted. Moving to the next card hands over (one
  shrinks as the other grows, so nothing under the pointer moves); leaving the row closes it;
  near the right edge it grows to the left. Best of 2026 and the category rows
  (`trailer-cell.tsx`). Desktop only; off under reduced motion and a data saver. Since
  2026-11-19 on every row of titles on Explore (Top 10, Creators' films on YouTube too); the
  rank and the film-type label hide while it plays. Sound: browsers only allow it after a click
  on the page (Chrome); Safari keeps it muted unless the site is allowed to auto-play.
  2026-11-21 on the Explore all canvas too (Ika: "autoplay on cover on the explore all";
  `canvas-trailer.tsx`): the canvas's tiles can't move aside, so a 16:9 frame as tall as a poster
  (about 515 × 290) is drawn open from the tile over its neighbours, kept in view and clear of
  the top bar, help line and Send feedback; dragging, scrolling or arrow keys close it, a click
  opens the title, the background sound rests while it plays. Shared player code:
  `trailer-player.ts`.
- **VE3. Calm visuals in the flow screens.** Project page: built 2026-11-19 on computers (Ika:
  "now the project page cover backdrop"): a soft, blurred wash of the project's cover behind the
  header, from under the top bar to the tabs (same picture as the thumbnail, no second download;
  faint enough for the title's contrast in light and dark). Not in Figma yet. Still to do:
  template cards showing the document itself (needs Figma).
- **VE4. Explore home is different on each visit.** Built 2026-11-19 (Ika: "randomize what's
  displayed on explore home on each load"): every row of titles shows a different ten each
  visit, kept in the row's own order (rank for Best of 2026, release order for the classics);
  By studio, By cast & crew and By festival show a different ten too. Top 10 stays ranked.

## 00. Logged 2026-11-18: beta testers, Joshua's idea, Alvin's second review, Inbar's design review

Nothing here is built yet unless marked. Sources: messages from beta testers (Paballo, Mbalenhle,
Joshua, Alvin) and Ika's call with Inbar on 2026-11-16 (Gemini notes, checked against what's in
the app).

### What testers say (social proof)

Kept word for word. Ask each person before their name goes on the site, a deck or social posts.

- "Wow bro! It's quick and efficient!" — Paballo Mavundla, actor (South Africa)
- "I saw the explore page🥺 its literally so so cool hey" — Mbalenhle Banda
- "Genuis" … "1000938392827292628291910273649473020101 percent! its very cool" — Mbalenhle Banda
- "A seamless start! So excited bro!" … "Again… Im so proud brother!!!" — Joshua
- "I doubt I'll be needing Notion!" — Joshua
- "I read the roadmap and I'm honestly impressed. You took my notes seriously and moved fast …
  The workflows by role are exactly what I was hoping for. Seeing Plan a client photoshoot under
  Photographers made it click for me, and the Shot List (Photo) with the How to use it steps is
  really clean." — Alvin

### A. Joshua: a meeting companion

| # | What | Today | Implications | Size |
|---|------|-------|--------------|------|
| FB1 | **Meeting notes companion**: records a call and gives a summary, actions (plan of action) and deliverables; share the notes with guests who don't use Nia yet; Google Meet first, then Teams and Zoom; maybe FaceTime and WhatsApp calls | Nothing. "Start from a brief" (record a voice note → an AI draft project) is designed, not built | Needs the Copilot (Milestone 5): the summary arrives as a proposal card, and actions become tasks or documents only on Apply. Recording consent (everyone on the call told; POPIA and GDPR). Meet, Teams and Zoom need a meeting bot service or each platform's own recording and transcript access; FaceTime and WhatsApp have no way in for other apps, so they're out. Sharing with guests can reuse the view-only link. Shares transcription with "Start from a brief" and BR1. 🔄 2026-11-18: outlined in [MEETINGS_SPEC.md](MEETINGS_SPEC.md); step 1 (Meetings under Documents, notes from any notetaker) live (Google Calendar + Meet + Gemini notes, uploads from any notetaker, under Documents → Meetings, proposals on Apply). 2026-11-19 (Ika): uploaded notes' formatting was off, points hard to change, action items slow to send to milestones, no way to start a project for a new meeting: all four built the same day | L |

### B. Alvin's second review (after reading the roadmap)

Checked Home, Projects, Templates and one Explore title page.

| # | What | Today | Implications | Size |
|---|------|-------|--------------|------|
| FB2 | **Home feels empty for a new person**: show the workflows for the role they picked, as the first step | Home is Recent projects and Activity only; workflows were moved off Home to Templates on 2026-11-10 (Ika: "too much on the home page"). Home already knows the person's group (`groupFor`) | Reverses Ika's 2026-11-10 call, so it needs her decision. A light way: only while someone has no projects, Home's empty state shows their group's three workflows (detail on demand, gone once they start). Inbar asked for the same (FB16) | S |
| FB3 | **Template preview: the list on the left gets squeezed and workflow names overlap** | ✅ 2026-11-19. Found with the preview docked on the right: the list kept half the page but laid itself out for the whole screen, so the table's fixed columns ran into each other and the workflow names squeezed | The template list and Workflows now size themselves by the space they have (container queries): beside the panel a row is icon, name and phase, and workflows sit three across only when they fit | S |
| FB4 | **Sign-up role page: Content creator looks already picked**; make Photographer a main button | ✅ 2026-11-19. Photographer was only in the long list, and a chosen tile was grey, like a tile under the mouse | Photographer is a main tile (one for each of the four groups; Production Assistant moved to the list); a chosen role is Nia Blue with a tick | S |
| FB5 | Own web address instead of vercel.app | ✅ `app.niatechnologies.co` is live (the old vercel.app address still works) | Share the new address from now on (testers, emails, the deck) | — |
| FB6 | **Explore title, What to study: a few stills and the colour strip at the top** | Titles have palettes, and press-kit titles have stills; not at the top of the page | Part of EX6 (production details index): one design for the study section | S–M |
| FB7 | **Tags you can tap** to find titles with the same look | ✅ 2026-11-19: a tag under Production notes opens Explore search narrowed to it, across all of Explore (EX7) | — | S |
| FB8 | **Production notes above the box office numbers** | Box office numbers come before the production notes | Reorder in EX6's design | S |
| FB9 | **"Recreate this look"**: builds a shot list and mood board in their project from a title | "Add to project" adds the title as a reference; E1 ("Start a project from this") waits for the Copilot | An AI proposal (Apply / Modify / Dismiss) into the chosen project: a shot list from the press kit and stills, references as the mood board. Ties to E1, BR2 and B3. Alvin: "AI gives facts, but Nia can help people use them" | M–L |
| FB10 | **Real, checked details on cameras and lighting** | Press kits list crew and some production notes; camera and lighting aren't consistent | Fields in EX6 with a source for each; never guessed (Explore's "link, never copy" and credits rules) | M |
| FB11 | **Tips from real crew in the comments** on Explore titles | Comments exist on projects only | Comments on titles, with who wrote them and their role; needs moderation and a rule on who can post (Explore is curation). Ika's decision first | M |
| FB12 | "It still takes us back to posting some already done stuff": show finished work made with Nia | — | Same as B4 (example projects) | — |

### C. Inbar's design review (call, 2026-11-16)

Inbar saw Nia as a production operations platform for creators and small studios, with Explore as
an inspiration and study library, not distribution.

| # | What | Today | Implications | Size |
|---|------|-------|--------------|------|
| FB13 | **Onboarding images are fashion shoots**: use one consistent set of production photography (on set, crew at work) | The onboarding images are fashion shoots | Ika picks a set from her own work (rule: imagery from the user's own work; people only with consent). Also settles UX20 (the *Sinners* still) | S |
| FB14 | **Fewer onboarding questions**, and the answers should change what you get | 5 screens ("Step N of 4"); the role picks your group for the tour and What's new, but nothing you can see changes | Cut to what Nia uses (name, role, workspace) and make the role visible straight away (FB2, B6). Item 7 and B8 overlap | S–M |
| FB15 | **Template thumbnails show the template, not a gradient** | Gradient covers; the miniature preview has waited on Figma since 0.4 | A small drawing of each template's real layout (columns, headings). Design first (Claude Design, then Figma) | M |
| FB16 | **Home shows starting points**: templates or example projects | 🔄 2026-11-19: "Get started with" under the welcome (New project, Meeting, Explore, Collection, Templates) | Role-based workflows (FB2) and example projects (B4) still open | — |
| FB17 | **Exports carry Nia's branding with no team logo option** | Downloads say "Generated by Nia" | Already D2 and B18 (brand kit, Pro) | — |
| FB18 | **Template looks**: background and font choices, and several versions of each template with distinct designs, without losing what makes them work | One look per template, Geist | Touches the fonts rule (Geist only is for the interface; documents may differ): Ika's dated decision first. A few designed looks per template beat free styling (minimalism). Ties to B18's brand kit | M–L |
| FB19 | **Community profile**: start it inside Settings for a gradual rollout; for networking and collaboration | Person pages for film people; Portfolios beta (test accounts); Settings → Profile | Design first; decide how it relates to Portfolios and B15 (adding crew by Nia username) | M |
| FB20 | **Brand work (research, not a build)**: map direct and indirect competitors; a mood board (colour, where content sits, positioning); movie poster typography; production companies' websites; ideas from the physical world (cinemas, film festivals) | Brand rules set 2026-10-31 (greys, Nia Blue, Geist) | Ika's tasks. Any change to the brand rules gets a dated entry in decisions.md before code | ⏸ |

### D. Ika on Explore search (2026-11-19)

| # | What | Today | Implications | Size |
|---|------|-------|--------------|------|
| FB21 | **Searching a name shows the person's profile**, not only the titles they're in ("zendaya" showed five films and no Zendaya) | ✅ 2026-11-19. People, studios and festivals are matched by name on the server (`findExploreNames`, 4,110 people) and shown as themselves: in the list as you type, a People row, and Best match when the search is that name | ✅ 2026-11-19: the top bar search uses the same lookup (everyone credited, ranked the same); a person's titles come with them in billing order | M |
| FB22 | **Best match, executed better** | ✅ 2026-11-19. Was the first result even when several tied (The Odyssey for "zendaya", by taste). Now (`pickBest`, name-search.ts): a title named exactly what was typed wins wherever it ranked; else a name that's the whole search and fits better than any other; else a title clearly ahead; when many fit alike ("golden hour", "tom"), nothing is crowned. A person leads with "Titles with …" in billing order, "as MJ" under each; Best match sits first in the list as you type, so Enter opens it | Two entries for The Odyssey (`the-odyssey`, `film-the-odyssey`) in the credits data; only one shows on Explore | M |

### How these connect (study notes)

- **Two reviewers, one point: a new person needs a starting point.** Alvin (FB2) and Inbar (FB16)
  both want Home to show where to begin, and Inbar (FB14) says onboarding answers don't change
  anything visible. One change answers all three: the role chosen at onboarding fills an empty
  Home with that group's workflows. It needs Ika to revisit the 2026-11-10 Home decision.
- **Explore's study page is one design, not six fixes.** FB6–FB10 all belong in EX6 (the
  production details index). FB9 ("Recreate this look") is the answer to "why not just ask an AI".
- **Quick fixes first:** FB3 (preview overlap) and FB4 (role page looks pre-picked) are small bugs
  people hit on day one.
- **Biggest new idea:** FB1 (meeting companion) waits for the Copilot; record it, don't start it.

---

## 0a. Logged 2026-11-18: platform audit (the code)

Read-only pass over `src/` and `supabase/migrations/`: access rules, server actions, bugs, the
CLAUDE.md rules, unused code and speed. The 2026-11-12 audit's open items (below) still stand and
aren't repeated. Fine: TypeScript and lint clean, 168 tests pass; all 39 tables have access rules
on, every behind-the-scenes database function is locked to Nia's own schema, and only the share
link's functions open to signed-out visitors; the image routes, invite email and Instagram reader
take only what they should; no `motion/react`, masonry, hex colours or stray `cn` imports; no
database reads waiting on each other that could run together; global search loads on first use.

| # | What | Status |
|---|------|--------|
| PA1 | **Portfolios can publish someone else's work.** Adding a project to a portfolio only asks "can they see it" (`20261114000000_portfolios.sql`, "Workspace members add portfolio projects"), so a person shared on a project as Can view can put it in their own portfolio, publish, and its final pictures and films appear on the public `/p/…` page (read with the admin key) | 🔄 2026-11-18: the public page and editor use only the portfolio's own workspace's projects; `20261123000000_portfolios_own_work.sql` (database rule) not yet in effect: on 2026-11-19 a Can view collaborator could still add the project (two test accounts); run it again. No portfolio had another team's work |
| PA2 | **Portfolio link preview can show any project picture.** `cover_file_id` isn't checked against the portfolio's projects; the page itself checks (`loadPublic`), the preview picture doesn't (`publicPreview`, `src/features/portfolios/data.ts`) | 🔄 2026-11-18: the preview picks its cover from the page's own work; the same migration checks covers (not yet in effect, see PA1) |
| PA3 | Portfolios beta list (`PORTFOLIOS_BETA_EMAILS`) is checked in the app only: any signed-in account can make and publish a portfolio straight through the database | ✅ 2026-11-18: the public page, its title and preview show only portfolios made by someone on the list |
| PA4 | Meetings step 1 shows nothing on the live site until `20261120000000_meetings.sql` is run (the app copes without it) | ✅ run 2026-11-18 |
| PA5 | Titles off the heading standard: template preview pop-up (`preview-modal.tsx:168`) and press kit pop-up (`press-kit-preview.tsx:85`) use `text-display`; Timeline's phone note uses `text-h3` (`timeline-locked.tsx:12`) | ✅ 2026-11-19: all three at the page-title size; `nia/heading-style` now fails lint |
| PA6 | Navbar's desktop edge is 24px (`lg:px-6`, from NAVBAR_BUILD.md) and pages are 30px (`md:px-page`), so the logo and page content don't line up; the spec predates the 2026-11-12 page-edge rule | ⏸ Ika decides |
| PA7 | Cast & crew profile with no email: the greyed-out Email button is blue; the working one is grey | ✅ 2026-11-19: both grey (`secondary`) |
| PA8 | Unused: `MarqueeColumns` and `ScrubFilmstrip` (`src/components/nia`, nothing imports them since 2026-10-23) and the package `@radix-ui/react-switch` (`radix-ui` covers it) | ✅ 2026-11-19: deleted with `DownloadPdfButton`, tag `parked-2026-11-19-unused` |
| PA9 | Switches that are always on (`exploreUnlocked`, `previewPanel`, `portfoliosBeta` in `src/lib/features.ts`) keep their "off" code; CLAUDE.md still names `features.onboardingExtrasShown`, which is gone | ⬜ |

## 0b. Logged 2026-11-19: ideas from Astryx (Meta's open-source design system)

Ika asked how github.com/meta/astryx could help without replacing what we have. We keep shadcn,
`src/components/nia` and Figma; Astryx is a reference, not a package we install.

| # | What | Status |
|---|------|--------|
| AX1 | **Design rules checked automatically.** `npm run lint` checks the CLAUDE.md Design rules (`lint/nia-design-rules.mjs`, 26 tests): no masonry, Geist only, sentence case, button shapes and heading styles fail lint; pixel values and raw colours warn until cleaned up. Not run: the `/dev/components` gallery | ✅ 2026-11-19 |
| AX1a | Its first run found 9 buttons with their pill shape overridden (`rounded-lg`/`rounded-md`): document header, scroll-tab arrows, Delete project, Edit details, project form, template editor | ✅ 2026-11-19: all pills; Delete project uses the red `danger` button (it was the blue one painted red, with a blue halo). `DownloadPdfButton` (`document-header.tsx`) was used nowhere: deleted with PA8 |
| AX1b | 67 pixel values in pages (46 have an exact theme size, named in the warning), 1 raw colour (profile photo overlay); the PA5 titles and the template miniature's `font-extrabold` fixed 2026-11-19 | ⬜ as each screen is next touched |
| AX2 | Astryx's ready-made layouts (table with a floating bar for changing many rows, filter tabs, step-by-step form with a review step, chat with citations) as references in Claude Design before Figma: cast & crew bulk changes, shoot days, Copilot | ⬜ when those steps start |
| AX3 | Check our own controls (`FilterChip`, `ChipMenu`, `SearchField`) against Astryx's written accessibility contracts (keyboard, screen reader) | ⬜ |
| AX4 | Score how well a fresh AI assistant follows CLAUDE.md on 10 Nia screen tasks, like Astryx's "vibe tests", to see which rules don't get through | ⬜ later, optional |

## 0c. Logged 2026-11-20: Nia as a desktop app (then mobile)

Ika asked how to prepare for desktop and mobile apps, starting with desktop. Nia needs its server
(sign-in, the database, server actions), so every app loads the live site rather than a copy
packed inside it; the work is making the site behave like an app.

| # | What | Status |
|---|------|--------|
| D1 | **Install Nia as an app.** Chrome and Edge offer Install (Mac and Windows), Safari offers File → Add to Dock; Nia opens in its own window from the Dock or Start menu with its own icon. App settings in `src/app/manifest.ts`, icons in `public/app-icons/` (from the existing Nia mark), the window bar follows light and dark (and the choice in Settings). Offline: Chrome's own "You're offline" screen with Nia's name and icon, no extra code | ✅ 2026-11-24 |
| D2 | **Check it in its own window.** Checked 2026-11-25 on the live site as the installed app (test account): 40 kinds of page load and each has a way back (navbar, Projects tabs, "← Back" or the Nia logo); email sign-in and Log out work; Google sign-in and Google Calendar go to Google and return to Nia's address (so into the app window in Chrome and Edge); downloads are made on the computer (blob), which app windows allow; outside links open in the browser except the Privacy page's Google policy link (fixed 2026-11-25). Safari waits on Ika (a Safari app keeps its own sign-in; Google may open in Safari). Then What's new | 🔄 Safari (Ika) |
| D5 | **Documents offline.** Each document opened keeps a copy on the computer (and again once edits settle; newest 20); offline it opens read-only with "Offline copy from 7:42. Reconnect to edit." and reloads live when the connection returns; any other page offline shows `/offline`, the documents on this computer; Log out deletes the copies. Nothing to switch on. `public/sw.js` (no library), `src/lib/offline-copies.ts`, `src/app/offline/`. Pictures inside documents aren't kept. Tested with the server switched off: 12 checks | ✅ 2026-11-25 |
| D6 | **Desktop notifications.** Step 1 ✅ 2026-11-25: while Nia is open in the background, the computer shows shares, access requests (`kind` shared) and comments and replies (`activity` rows worded "commented on" / "replied to your comment"); collaborators' edits stay in Updates; nothing pops up while you're looking at Nia; click opens the project (comments: its Comments tab). One switch, Settings → General → Notifications, on this device, asks the browser the first time; blocked shows how to allow it. `src/lib/desktop-notices.ts`. Tested with two accounts (7 checks). The Notifications tab waits for Ika's Claude Design draft (not readable from here). Step 2 ✅ 2026-11-27: also when Nia is closed. Turning on gives Nia the browser's push address (`push_subscriptions`, `20261127000000_push_subscriptions.sql`); a database webhook on new notifications calls `/api/push` (secret header), which sends with web-push (`src/lib/push.ts`); the service worker shows it unless a Nia window is in front, and a click opens the page. Off and Log out remove the address. Migration run, webhook `push_on_notification` (Integrations → Database Webhooks, Insert on `notifications`), three Vercel keys in production; tested 2026-11-27 in the Safari app with Nia quit: a direct test notice and a real comment from a second account both arrived | ✅ 2026-11-27 |
| D7 | Explore all → Timeline shows a page error (React #418: the server and the browser draw different text), in the browser too | ⬜ |
| D8 | **More notifications** (Ika, 2026-11-27; 4 parts). Part 1 built 2026-11-28: a new document in a project (everyone on it, now on the computer too, opening Documents); added to a cast or crew (only that person, when they're on Nia by account or email; "Ask for access…" when they can't open the project; opens Crew & talent); shoot dates, due date or deliverables changed (everyone on the project, with the new dates or count); budget changed (owner and editors only). The same person's changes of one kind within 10 minutes stay one notification. Each notification now carries `event` and `actor_id` (`20261128000000_more_notifications.sql`), and the computer's rules and Updates read it (`src/lib/notice-rules.ts`). Tested on a copy of the tables (PGlite, 15 checks). Part 2 live 2026-11-28: @mentions in project comments (type @, pick someone on the project by name, @username or exact email; they get "… mentioned you in …", opening Comments; told once per comment, also when an edit adds them; owner or person replied to who's mentioned gets the mention instead of "commented on"/"replied to"; `mentions` table, `mention_people`, `20261129000000_mentions.sql`; the editor's @ list in `rich-text-editor.tsx`, shown as "@Name" by `rich-text.tsx`; PGlite, 13 checks; browser test with the two test accounts: list, pick, send, saved code, notification). Part 3 live 2026-11-28: @mentions in meeting notes (the same @ list, saved as codes) and documents (typing @ in a text box suggests the project's people with a username and writes their @username; @ and an exact email also counts), told once per meeting or document when it saves, with their line, opening that meeting (`?meeting=`) or document (`link` on notifications, new); `20261130000000_mentions_notes_documents.sql`, `src/components/nia/mention-field.tsx`, `src/lib/mention-people.ts`; PGlite, 9 checks; browser test with the two test accounts in notes and a Filming Notice (44 of 49 accounts have a username; the rest can be mentioned in documents by @email); part 4: mentioning people outside the project (notification or email with Ask for access, limits against spam; needs a Resend sending address). Inbox messages with the Inbox | 🔄 part 1 live 2026-11-28 (migration run) |
| D3 | A Mac and Windows app you download (Tauri) only when there's a reason the installed web app can't meet: offline call sheets, notifications on the desktop, files from the computer, the Mac App Store | ⬜ after the beta (BUILD_PLAN) |
| D4 | Phones: the same install on Android and iPhone (Share → Add to Home Screen) first; App Store and Play apps later need more than a website in a frame (Apple's rule) | ⬜ after desktop |

## 0. Logged 2026-11-12: UI/UX audit of the live site

Headless Chrome, 47 views (desktop, phone, tablet, dark), test account 2. Screenshots stay local in
`.playwright-mcp/audit/` (ignored by git). Fine: every page under 2.3s, no console errors, no
sideways scroll on phones, Geist only, no all-caps, dark mode consistent.

| # | What | Status |
|---|------|--------|
| UX1 | Settings → General: Email, Push, Weekly digest, Default view, Language, Time zone, Auto-save, Version history save but nothing reads them (rule: grey out with `NotYet`) | ✅ 2026-11-12, removed (and Profile’s AI assistant card and Apple row); tag `parked-2026-11-12-settings` |
| UX2 | Phone, Cast & crew: toolbar runs off screen, hiding Add person and Status; cast table's Contact and Status cut off | ⬜ |
| UX3 | Floating Feedback button covers content bottom right (Home Activity menu, title-page chips, Settings switch) | ⬜ |
| UX4 | Plans sells AI credits before the Copilot exists; two equal primary buttons | 🔄 2026-11-25: the two blue buttons are now grey (Get Starter, Get Creator); AI credits still listed before the Copilot exists |
| UX5 | Explore titles show placeholders ("Recognition: To be confirmed", "Season 3 —") | ⬜ |
| UX6 | Settings and Plans light up the Home tab (navbar `match`) | ⬜ |
| UX7 | Titles off the heading standard (Filming Notice, person pages, Privacy, check-email, onboarding; Explore and project titles smaller on phones); the project title heading read as "Edit title" | ✅ 2026-11-12 |
| UX8 | Title Case: Pre-Production chips, Camera & Visual, Behind the Production, Notice Metadata, TV Series, Short Film, Production Company | ✅ 2026-11-12, shown through `sentenceCase`; template field labels left for a templates pass |
| UX9 | Explaining lines under titles (Cast & crew, Filming Notice, Settings, Plans) | ✅ 2026-11-12 (Plans keeps one line) |
| UX10 | Page edges 30 / 60 / 124px across tabs | ✅ 2026-11-12, one edge `md:px-page` (30px) |
| UX11 | Details/Manage switch square-cornered (`SegmentedControl`, also Plans and project files) | ✅ 2026-11-12, pill |
| UX12 | No-cover projects show a grey block that looks like loading (future build: no-cover look) | ⬜ |
| UX13 | Phone tap targets under 44px (crew email icons, show-password eye, text links, Monthly/Annual, tag chips) | ⬜ 2026-11-25: still, and the top bar's + and account buttons are 36px on every phone page; also crew email icons, Activity's More actions, a deliverable's remove |
| UX14 | Phone, project page: Adjust and Change cover always over the cover photo | ⬜ |
| UX15 | Phone, Home: the New project tile is a full card of empty space | ✅ 2026-11-19 (Home's dashed New project tile removed; confirmed 2026-11-25) |
| UX16 | Phone, Explore title: "Trailer" label overlaps the trailer's own text | ✅ 2026-11-25 review: Trailer sits on the picture, clear of the trailer's own text |
| UX17 | Template editor: the How-it-works card fills the first screen | ✅ 2026-11-25 review: the How it works card no longer fills the first screen |
| UX18 | Home Activity repeats share-link on/off lines; group repeats | ⬜ |
| UX19 | Person page: "Films" for a series; "leading actor · Creator" capitals | ⬜ |
| UX20 | Login hero is a *Sinners (2025)* still: rights? (rule: imagery from the user's own work) | ⏸ |
| UX21 | Templates: the same templates up to four times (Just added, featured row, Suggested for you, category sections in three forms); 210 controls | ✅ 2026-11-13, one list by category; tag `parked-2026-11-13-templates` |

## 1. Logged 2026-11-08: Ika's update list and Alvin's feedback (not started)

Nothing here is built yet. "Today" is what exists in the app now. "Implications" is what it would
touch: the rules in CLAUDE.md, data and permissions, design, plans, and other items it depends on.
Size: S (a day or less), M (a few days), L (a week or more, or several steps).

### A. First-run value: who Nia is for, and getting to an outcome fast

| # | What | Source | Today | Implications | Size |
|---|------|--------|-------|--------------|------|
| B1 | **Explore as the front door.** Browse and study references before making an account; sign up only to save, study deeper or start a project | Ika; Alvin agreed | Signed-out visitors are sent to `/login`. Explore is early access only (`has_explore_access()`, invite codes) | Reverses two standing rules (Explore early-access only; bare domain routes by sign-in state), so it needs Ika's decision first. Public pages need: a signed-out Explore that reads no user data; what a visitor can and can't do (save, Cast & Crew View all, timeline); Explore's "link, never copy" and credits are already public-safe, but ~280 titles wait on the TMDB licence and the TMDB credit must show to visitors; search engines will index it (titles, people pages); rate limits on the still and image routes; Top 10 counts must ignore visitors. Then onboarding starts from what they were doing ("Save this to a project") | L |
| B2 | **Say who Nia is for, before sign-up.** A short intro of the vision and who it serves (filmmakers, photographers, creators, agencies, production teams) | Alvin | Sign-up hero is a slideshow of Ika's images; no line on who it's for | Copy first (plain, no slogans, "No catchy AI copy"). Could live on the sign-up hero, the share page and B1's front door. Pairs with B1 | S |
| B3 | **Guided workflows: start from a goal, not a template.** "Plan a photoshoot" → shoot brief, shot list, mood board, model release, delivery checklist; "Plan next week's content" → Day in My Life, Product Review, GRWM, Storytime, Tutorial; "Prepare for production" → budget, call sheet, crew list, equipment log | Ika (paraphrasing Alvin) | Templates stand alone; a project can hold documents; the Editorial Shoot workflow (Fix 13 / 3.1 launcher) is Ika's named priority but not built | ✅ Built 2026-11-10: twelve workflows, three per ICP, on Home and Templates (`src/features/workflows`). Was: This is the 3.1 launcher grown into a general "workflow" (a named bundle of templates plus a project). Needs: a workflow list per goal and role, which templates are missing or not yet working (model release, delivery checklist and shoot brief may not exist), one-tap "create project with these documents" (free-plan limit is 5 documents per project and one of each template: a workflow may hit it), Claude Design first. Strongest answer to Alvin's main point | L |
| B4 | **Example projects.** A few finished projects from start to finish (photoshoot, creator campaign, commercial, short film) to show what success looks like | Alvin; Ika | Explore shows finished films (by design, "Explore models finished projects"), not Nia projects | Needs real projects with permission (rule: imagery comes from the user's own work; pictures of people only with consent). Read-only, probably via the existing share-link page. Could double as B3's demo and B1's front door. Ask: who curates, and is there a bar for showing one (Alvin asked) | M |
| B5 | **"If you used Nia for the first time again"** answers: understand what success looks like quickly; personalisation; examples before sign-up | Alvin | n/a | Feeds B1–B4 and B6. Not a build item on its own | — |
| B20 | **Value sooner: less to fill in at the start** (Ika, 2026-11-15: adding crew "with full details each time may be time consuming and some of those details may not yet be confirmed"; shot lists where a team "may only have references"; "less overwhelming for beginners and experienced teams") | Ika | Add person was a ten-field pop-up; documents ask for every column at once | Five parts, in order: (1) quick add people ✅ 2026-11-15; (2) shot list from references with a More detail switch ✅ 2026-11-15 (both shot lists); (3) Essentials or all details on every template; (4) documents pull people from Cast & crew (Milestone 4); (5) a new project needs only a name, then one next step at a time. Measure: new project to first useful document, under two minutes | M |

### B. Personalisation by role

| # | What | Source | Today | Implications | Size |
|---|------|--------|-------|--------------|------|
| B6 | **The role chosen at onboarding should shape the app.** Alvin chose Photographer and Home promoted Production Budget, Script Breakdown and Series Bible | Alvin | Suggestions already weight the role (`recommend.ts`: +6 made for the role), but only templates that work in the editor are offered, and few photography ones work, so film ones fill the row. What's new is already weighted by group | Mostly a template gap, not a ranking bug: build the photographer's core templates (ties to B3). Also: what Home leads with per role (the template row, Explore picks, the empty-state copy). Rule from Ika: multidisciplinary people mustn't be boxed in (see B8) | M |
| B7 | **Filter templates by profession or creator type** (Photography, Film & TV, Content creation, Producing, Agency / client work) as well as by production phase | Alvin | Filters by phase and category; each template already lists the roles it's for (`icps`) | Small: a chip row in the existing filter bar (`filter-bar.tsx`, Marketplace look). Grouping names need Ika's OK (don't invent categories) | S |
| B8 | **Don't limit people to one role** (nonois.co): let them try everything and decide | Alvin; Ika | Onboarding asks one profession; Settings → AI assistant has "I work as…" | Let people pick several roles, or weight but never hide. Touches `profiles.profession` (one value today): a migration if it becomes a list | S–M |
| B9 | **Greeting uses the surname.** "Welcome, bukenya" instead of "Welcome, Alvin" | Alvin | The first word of the full name (`name.split(" ")[0]`); names written surname first, or a Google name in that order, greet by surname | ✅ Done 2026-11-10: Settings → Profile has "What should we call you?" (kept on the account, no migration); otherwise Google's first name, then the first word with a capital (`first-name.ts`). Was: Bug. Ask for "What should we call you?" (a first-name field, or check at onboarding's name step) instead of guessing. Small migration if it's a new column | S |
| B10 | Template library will need organising as it grows | Alvin | 63 templates; working ones lead each row | Covered by B7 and B3 | — |

### C. Projects: files, references, sharing and people

| # | What | Source | Today | Implications | Size |
|---|------|--------|-------|--------------|------|
| B11 | **Files section under each project**: one place to manage everything uploaded | Ika | Uploads, tags (Reference, Raw, WIP, Final asset, Brief), Archive, restore and delete live inside the project page (P3, P4, A8) | A project sub-page like Cast & crew (`/projects/[id]/files`): list or grid, filter by tag and kind, bulk select, rename, move, version (B16). Mostly reuses `project-files.tsx`. Design first | M |
| B12 | **Carousel view for references** | Ika | References show as a grid; the ring carousel (R1, Bencho) was planned but not built, and the prototype carousel was removed in the 2026-11-01 audit | Restore the Carousel from tag `parked-2026-11-02` or build R1 fresh; keyboard and reduced motion; animation is allowed only for listed cases, so a carousel needs Ika's OK as an exception or a no-loop design | S–M |
| B13 | **Share final assets only**, as a gallery, a PDF or a link to the project | Ika | The view-only link shows the whole project; files can be tagged Final asset, and final assets show under the description | A second kind of share link scoped to Final asset files (new token kind or an option on the link), a gallery page, a PDF export of the gallery, private storage served by signed links that expire. Watermark or download rules? Plan limits (Pro?). ✅ Live 2026-12-14: Share → Final assets gallery opens `/gallery/[token]` (view, download one, Download all as a zip). PDF, watermarks and limits later | M |
| B14 | **Permissions that fit real workflows.** Who sees and edits what (a photographer shouldn't edit the invoice) without being too strict for multidisciplinary people | Ika | Project roles are owner, Can edit, Can view (`editor`/`viewer`); anyone who can edit can edit every document | Biggest data change on this list: database rules (RLS) per document kind or per document, e.g. money documents (Invoice, Budget) owner and producer only; a role per person on the project (from Cast & crew departments?) and per-document overrides; request access. Needs a design of the few roles that matter, then a migration Ika runs, then tests with two accounts. Do before B15 and B17 | L |
| B15 | **Add cast and crew the quick way**: Nia username or email that fills in from their profile, plus a role; the longer form for more detail; people accept or decline being added | Ika | 4.1 People: add pop-up and edit drawer; someone with the same email in the workspace is reused; the people picker (`find_people`) exists in templates; linking a person to their Nia account is the open 4.1 to-do | Finishes 4.1. Accepting = a notification with Accept / Decline (like invites); until accepted, show only what they typed, never their Nia photo (consent rule). Ties to B14 (what an added person can see) | M |
| B16 | **Version history** for documents (and files) | Ika | Autosave; Undo/Redo only while the document is open | A versions table (snapshot on a pause or on close), a history panel with restore and compare; files keep old uploads. Storage and plan limits (versions kept on Free?) | M–L |
| B17 | **Live collaboration** | Ika | The project page updates live for others in 1–2 s; documents aren't edited together live | Real-time co-editing of documents: presence (who's here), live cursors, and merging edits without overwriting (a CRDT such as Yjs over Supabase Realtime, or a service). Must work with autosave and B16. Largest build on the list | L |
| B18 | **Import brand assets and context** (logos, colours, fonts, tone, past work) | Ika | None. D2 (Pro: your own logo on downloads) is waiting | A brand kit per workspace: storage, a settings page, used by downloads (D2), templates and later Copilot (Milestone 5: AI proposes, the producer decides). Plan gate (Pro) | M |

### D. Data and privacy

| # | What | Source | Today | Implications | Size |
|---|------|--------|-------|--------------|------|
| B19 | **Anonymous usage data, with a line at sign-up** and a way to opt out | Ika | No analytics service. Nia already stores some usage tied to accounts: `template_events` (opens, uses, searches), Explore views for Top 10 | The pasted clause names "T3 Code": it was copied from another product and must be rewritten for Nia. Decide the tool (Vercel Analytics is cookie-free and simplest; PostHog for product funnels) and what's collected; update the privacy page; an opt-out in Settings that's honoured on the server; never personal data in addresses or events; check POPIA and GDPR wording. Measuring time-to-value (B1–B3) needs this first | S–M |

### How these connect (study notes)

- **One theme runs through Alvin's feedback: show the outcome first.** B1 (Explore before sign-up), B3
  (workflows by goal), B4 (example projects) and B6 (role shapes Home) are four doors to the same room.
  B3 is the core: it gives B4 something to show, gives B6 something per role, and is already Ika's
  stated priority (Editorial Shoot).
- **Measure before and after.** B19 should come early so time-to-first-project can be compared once
  B1–B3 ship.
- **People and permissions come before collaboration.** B14 decides what B15 (adding people), B13
  (sharing) and B17 (live editing) are allowed to show. Building B17 first would mean redoing it.
- **Rules that would change:** B1 (Explore early-access only; signed-out routing), B12 (motion
  exceptions), B8 (one profession per person). Each needs Ika's dated decision in decisions.md.
- **Cheap, high-value first:** B9 (greeting bug), B7 (profession filter), B2 (who Nia is for).

---

## 2. Still open from before

| # | What | Status | Notes |
|---|------|--------|-------|
| 1 | Sign-up email: branded email, link that works on any device, 6-digit code | ⏸ | Last test sent no email: check junk, Resend → Emails, Supabase → Logs → Auth; then link and code on a phone; DMARC; remove old redirect URLs |
| 7 | Onboarding: "How will you use Nia?" | ⬜ | Draft in Claude Design first. Now overlaps B3 and B8 |
| L1 | Loading screen with a status bar | ⏸ | Waiting on a Claude Design draft |
| R1 | References as a ring carousel | ⬜ | Now B12 |
| W1 | Set up your workspace on Home (stepper) | ⬜ | Claude Design draft first |
| 10 / 13 | Template 01 opens the project launcher; Editorial Shoot workflow | ⬜ | Ika's priority. Now part of B3 |
| 11 / 12 | Project sections; two projects open at once | ⏸ | Claude Design first |
| 14 | Review the build history for missed fixes | ⬜ | This list is the first pass |
| C2 | Generate a project cover (paid AI) | ⏸ | Later; needs an image service key |
| D2 | Nia mark on downloads; Pro removes it or uses your logo | ⏸ | Ties to B18 |
| G1 / G2 | Google sign-in shows the Supabase address | ⏸ | Ika: Google Auth Platform branding; custom auth domain is a paid add-on |
| E1 | Explore title → "Start a project from this" (AI proposal) | ⬜ | Explore side is built; the proposal waits for Copilot (Milestone 5). Ties to B3 |
| 1.3 / 1.4 / 2.2–2.5 | Plan steps still open | ⬜ | See CLAUDE.md → Progress (Team Members, sort, Next shoot, Complete your profile, onboarding extras) |
| 4.1 | Cast & crew: link a person to their Nia account; Nia photos in the project row; people's own pages | 🔄 | Now B15 |
| 4.2+ | Locations, shoot days and the schedule; documents fill themselves; Shoot Day screen | ⬜ | Milestone 4 plan agreed 2026-11-01 |
| 6.3 | Settings: Notifications and the other tabs | ⬜ | Notifications draft exists in Claude Design |
| NAV | Desktop navbar N4 ("Try" ideas), N5 (gallery, fallbacks), N6 (full check); Figma frames | 🔄 | NAVBAR_BUILD.md. Built from Claude Design boards; Figma reconcile still to do |
| EX1 | Explore: notify people of new titles they'd like; let people suggest titles | ⏸ | Design rows A–E on the Claude Design canvas; Ika to pick before anything is built |
| EX2 | Explore: covers for the titles waiting (done 2026-11-10 with TMDB's free API during the private beta: 74 posters); the 289 studio-catalogue titles; weekly import | 🔄 | Commercial licence before Nia charges anyone; confirm "One on One" and Tyler Perry's "Love Thy Neighbor" |
| EX3 | Explore timeline steps E (colour band, filter) and F | ⬜ | From the timeline spec (pasted 2026-11-01; not in the repo) |
| EX4 | Explore: add the 289 studio-catalogue titles (Avatar, Squid Game, Parasite, Oppenheimer…) now posters come from TMDB | 🔄 | 136 of 312 on Explore (batches 1–3, 2026-11-10); from now 2–3 at a time, each with its press kit (Ika). Each needs a collection (existing ones only), study note, tags, trailer, press kit, credits, date, palette; batches of about 25 |
| BR1 | **Paste a brief, get a Space**: a Canva, PDF or Slides link is read and proposed as a project (concept → brief, chapters → looks, quotes to clear, film references), each part kept or dropped; plus suggested additions (releases, pull sheet, research) | 🔍 | Ika, 2026-11-11, from Hermosa Marca's "The constraints of womanhood". Designed: Spaces canvas, screen 7. Needs Copilot (Milestone 5) and a way to read the link (Canva's public view renders in the browser) |
| BR2 | **Nia spots the reference**: a film named in a project is matched to Explore and offers its production details (staging, crew, press) to add; a film not on Explore is queued, built, and suggested back when ready | 🔍 | Ika, 2026-11-11 (Barbie, America Ferrera's monologue). Designed: Spaces canvas, screen 8. Builds on project_references, press kits and the title pipeline |
| EX5 | Explore: automated AI tagging for search, recommendations and personalisation by ICP | 🔄 | Ika, 2026-11-10. Builds on tags.ts and match.ts; tags proposed at import, from a fixed list, checked before they go live |
| EX6 | Explore: a structured, consistent production details index on every title page, tied into projects, templates and Home | 🔍 | Ika, 2026-11-10. Needs a design (Claude Design, then Figma) before code |
| EX7 | Explore search (titles, directors, cast and crew, production tags): a search box and production-detail filters (Look, Camera, Setting, Mood) on the Explore page, shaped like Templates search; results in place of the rows; in the address; menus offer only what fits; taste breaks ties | ✅ | Ika, 2026-11-19. Built from existing pieces; Figma reconcile pending. Answers FB7 |
| EX8 | Explore franchises: films and series with five or more instalments, each instalment its own title, grouped on a franchise page and found in search | ✅ | Ika, 2026-11-21. Shipped with five (Hunger Games, Lord of the Rings, Matrix, Shrek, Madagascar); more as asked. Franchise page and row need a Figma frame |
| EX9 | Explore: browse by genre. A Genre menu leads the search filters (Genre, Look, Camera, Setting, Mood), in the address (`?genre=`), offering only genres the search and other choices leave, most used first | ✅ | Ika, 2026-11-27. Platform genre words (`GENRES`); film pop-ups moved to them (Period → Historical, Science fiction → Sci-Fi, Sport → Sports, Spy → Thriller, Biographical → Biography, Slasher → Horror). Creator films count when their type is itself a genre (Fashion film, Branded content, Editorial). Figma reconcile pending |
| EX10 | Explore all by content type: view the canvas (and timeline) as Trailers · Interviews · Behind the scenes · Press events instead of covers; a click plays the piece | 🔍 | Ika, 2026-11-21. Studied: about 400 trailers, 325 interviews, 65 featurettes, 20 Q&As and press conferences (press kits + title pages); small kinds merged so the canvas doesn't repeat; reviews and articles have no pictures, so not on the canvas; interviews lean to studio titles (little Made in Africa or creators); videos have no publish date, so the timeline places them by release. Needs a design (Claude Design, then Figma) before code |
| EX10 | Explore layout: titled Explore with a grey Explore all button (canvas or timeline, the view last used) instead of a title that was a link; categories right after Top 10 and Recently added; By studio, By cast & crew and By festival merged into one Browse by row with a switch (Studio · People · Festival · Genre), the genre tiles opening Explore filtered to that genre | ✅ | Ika, 2026-11-28, from a UX review of the page. Figma reconcile pending |
| OPS | Ika: run `20261107000000_security_function_access.sql`; leaked password protection; paste the two email templates into Supabase; Vercel CLI account and extra projects; delete old branches | ⏸ | From CLAUDE.md → Next week |
| BETA | Beta pilot: invite the three groups, move them to Pro by hand, read `feedback_review` weekly | ⏸ | Alvin's feedback is the first written review |

---

## 2b. Future builds on record

Gathered 2026-11-08 from every earlier list: CLAUDE.md's Future builds (now and 2026-10-21), the
2026-10-22 Future fixes, the "Nia OS: product state, October 2026" doc, the "Creative Director
Role Analysis" doc, the old prototypes' notes (`~/Downloads/Nia Technologies/Old prototypes`,
private: holds press contacts) and the Claude Design canvases. Built items are left out.

**Designed or partly built**
- Start from a brief (Home: type, attach or record; an "AI draft" project with sources; Apply /
  Modify / Dismiss). Designed; needs Copilot, transcription, a drafts table, a per-plan limit.
- Cross-modal search and brief-to-project (2026-11-15): search Explore by mood or a dropped still,
  "You may also like" by look, a Brief proposes a workflow and references. Gemini embeddings in
  pgvector. Spec with Nia's real names: `docs/CROSS_MODAL_SEARCH_SPEC.md`; 5 open questions.
- One production profile + "Projects like this had": on branch `feature/core-features`, not merged.
- Explore new-for-you notifications and title suggestions: design rows A–E, waiting for a pick.
- Recently added, rethought: removed 2026-11-08, tag `parked-2026-11-08-recently-added`.
- Navbar N4–N6 and its Figma frames; Explore timeline steps E–F.
- Nia Learn (L0–L5 spec and screens on canvases).
- Link preview video: branch `link-preview-draft`, waiting for a direction.
- Marketplace: removed in the 2026-11-01 audit (tag `parked-2026-11-02`).
- Demo films for Coodie: Explore done; Projects and files, Cast & crew, Templates and call sheet,
  Share and collaborate, References and production details to make.

**Producing and running a shoot**
- Home that knows the phase (next shoot, today, double-booking warnings); Complete your profile
  (W1); shoot days, locations, schedule, documents that fill themselves; a project location field.
- Team Members; reference board (now B12); project cards' no-cover look, type chip, stage badge.
- Editorial Shoot launcher (part of B3); Storyboard and Casting Deck (picture storage); the 31
  undesigned templates; document toolbar in the pill style with downloads in one menu (check).

**From the Creative Director analysis (build order)**
1. Brief Builder + Inbox (email, WhatsApp, Slack into a structured brief, gaps flagged).
2. Production Room review and approvals (timestamped notes, client sign-off).
3. Pitch Builder (first deck from the brief). 4. Account home and Studio (load, review queue,
roster). 5. Radar (daily trend digest) and Wrap and Results (specs, rights, results, case study).
Open: client approvals inside Nia or by link; who pays; how much of a deck Nia writes.

**From the old prototypes**
- AI-filled production frameworks (most exist as templates; filling waits for Copilot); a crew
  roster with primary and secondary disciplines; Contacts and Events databases, events that
  start a brief; an archetype library (ties to Nia Learn).

**Data, launch and housekeeping**
- Explore in Supabase; TMDB weekly import; before launch (February 2027): TMDB licence, Meta
  oEmbed, JustWatch credit; the ~280 waiting titles (batches of about 25).
- Image resizing past Vercel's free allowance (Vercel Pro, or Nia's own resizer).
- Settings tabs and account deletion; privacy policy (B19); Figma reconcile; repository private?;
  Vercel CLI account and extra projects.
- Sounds on real speakers; phone dock tick on lift; a vertical creator film in normal Chrome;
  ElevenLabs commercial use before the demo films go out; delete the film test projects.

## 3. Shipped 2026-10-21 to 2026-11-08

**Explore**
- Made in Africa, Hollywood Classics (studio era, New Hollywood, modern classics, Black and POC
  leads), Greatest TV (sitcoms, drama series), By studio (312-title catalogue and the update run);
  creator films from Instagram, Vimeo and YouTube; 31 titles suggested by Mbali, Paballo and Ika.
- Every title: press kit (reviews, interviews, context), Cast & Crew (top 10 free, View all on paid
  plans), release date, palette, tags; trailer stills stand in for missing posters.
- Top 10 from what people open, save and use (now a numbered row like the press kits); Recently
  viewed; For you; Collections and Add to project. (Recently added was removed again on 2026-11-08.)
- Explore all as a canvas and a timeline (eras of film history; desktop only; open to everyone in the beta).
- An Explore all button bottom left on desktop; the pinwheel icon.

**Projects**
- Project details for production; Crew & talent, then the Cast & crew directory (add, edit, status,
  remove) as Milestone 4 step 1.
- Instagram links as references; final assets under the description; References from Explore and
  Inspiration for this project.

**Templates**
- Production Budget, Script Breakdown, Series Bible, Call Sheet – Detailed, Talent Roster Report,
  Content Production Guideline, Press Junket Brief and the 13 creator templates work in the editor.
- A mini tutorial in the preview and on first use; Just added row.

**Across the app**
- Dark and light mode (neutral greys, Nia Blue accent, follows the device); card hover sweep.
- Global search (tags, autocorrect, suggestions), the same on phones; filter rows that swipe on phones.
- Welcome tour and What's new since your last tour; pilot feedback (Send feedback).
- Back links return where you left off.
- Shorter onboarding; plain sign-up messages.
- Speed work (AVIF pictures, lighter pages); security headers.
- The 2026-11-01 audit removed parked features (Marketplace, Explore's Feed, the quick view, two onboarding screens,
  the Carousel; all kept in tag `parked-2026-11-02`).
- New desktop navbar (2026-11-08): frosted bar that stays at the top, search in the middle (N1–N3).

---

## 4. Archive

### The tracker as it stood on 2026-10-21

| # | Fix | Status | Notes |
|---|-----|--------|-------|
| 1 | Sign-up email: Nia-branded email, link that works on any device, plus a 6-digit code to type in (fixes "PKCE code verifier not found") | ⏸ | **Come back to this.** Done: Resend SMTP, branded templates, Site URL fixed to 9ahh. Open: last test sent no email — check junk, Resend → Emails, Supabase → Logs → Auth (rate limit? reused address?); then test link + code on phone; add DMARC; remove old nia-technologies redirect URLs |
| 2 | Favicon: Nia logo | ✅ | Logo saved in `design/brand/nia-logo.png` |
| 3 | Date picker on every date field, from the component library | ✅ | Project Production Info "Date" (the only date field today); new date fields must use `EditableDate` / `DateField` |
| 4 | Crop/adjust project cover and profile photo | ✅ | Shared `PhotoEditor` (round for photos, 19:10 for covers): new project, project page (Change cover + Adjust), Settings profile photo, onboarding |
| 5 | Shared links show the project cover as the preview image and the project title as the link title | ✅ | Projects without a cover show the NIA card (`public/brand/share-preview.png`) |
| 5b | New NIA wordmark as the main logo on the onboarding screens (and the share-link fallback image) | ✅ | `<Wordmark>` (`src/components/nia/wordmark.tsx`) on sign-in/onboarding heroes, share page and privacy page; originals in `design/brand/`. The round mark (`nia-mark-white-source.svg`) is saved, not used yet |
| 6 | Onboarding: profession list (scrollable, common roles first, then grouped by sector) | ✅ | Six common roles as tiles (incl. Production Assistant), then all roles by sector with a filter; names match the templates' roles so Suggested for you works from onboarding. Built without a Claude Design draft (Ika asked to go ahead) |
| 7 | Onboarding: "How will you use Nia?" primary use case step | ⬜ | Draft in Claude Design first |
| 8 | Collaborators end to end: invite by email or in-app (accept once), "Shared with you" on Projects, contributions, live updates and notifications | ✅ | "Shared with you" on Projects (uiarc cards, View opens the project); in-app invites. Notifications table + Home inbox (U1). Invitation emails: Resend (`RESEND_API_KEY` in `.env.local` and Vercel nia-os-web-9ahh, key "nia-os-web-app"), sign-up email's design, "Open project" or "Join Nia", replies go to the owner (`src/lib/project-invite.ts`); sending checked live. Live project page (`project-live.tsx`, migration `20261023000000_projects_realtime.sql`): changes by others show in ~1–2s, a field being typed in keeps its text; tested with two accounts |
| 5c | Black wordmark above the form on phones (sign-in and onboarding) | ✅ | |
| L1 | Loading screen template for the whole platform, with a loading status bar (reference: Ika's "Installation Complete" screenshot, 2026-10-19) | ⏸ | Ika's choices: full screen on arrival (after sign-in / sign-up / onboarding) and for longer jobs (creating a project, later exports); moving between pages inside the app shows only a thin bar under the navbar plus the grey placeholders. Status bar only, no spinner. Waiting on a Claude Design draft, then Figma, then build (`LoadingScreen` + top bar in `src/components/nia`, in the component library). Bar fills smoothly and stops under reduced motion |
| T | Templates rebuild from `TEMPLATES_BUILD.md` (63 templates, flat black and white, Showcase / Compact / Index, search, preview pop-up, Suggested for you, template engine, Editorial Shoot workflow). Runs before Fix 6, one build step at a time | 🔄 | Steps 1–3 done: data; gallery with "Templates" title, "Search 63 templates" box (search on Enter, best match + also relevant), filter chips incl. Administrative and Camera & Visual, Showcase / Compact / Index, flat black line icons (Lucide). Step 4 done: suggestions while typing (top 5, Best match, matched words, See all results, arrow keys / Enter / Escape). Step 5 done: preview pop-up (click or 0.8s mouse hover, ← → and Esc, expand, `?preview=` link so Back closes it and links share, related templates, full screen on phones). Step 6 done: Suggested for you (uiarc cards, reason on each, I work as…, Reset what Nia learned; views / uses / searches saved to `template_events`). Step 7 (engine, TEMPLATE_ENGINE.md §8) part 1 done: `src/features/templates/engine/` (fields, text, letter; Undo/Redo; autosave to `documents`, created on first edit, `?doc=` reopens), `/templates/[code]`, Filming Notice from Figma 840:29449; toolbar shows only working actions; Download PDF (print) split button with Word / Markdown / .txt (uiarc split-button, Ika 2026-10-19); no Save button until step 8. Next: engine part 2, tables. Replaces 9, 10 and 10b below |
| T1 | Templates page: heading "Start from a proven path" becomes "Templates"; remove the "New template" label on cards | ✅ | Done with build step 2 |
| U1 | Home: updates, notifications and inbox as swipe rows (uiarc `swipe-actions`: swipe to archive / mark read, full swipe commits) | ✅ | `src/components/home/updates.tsx`, live via Realtime; migration run. Checked desktop + 375px: arrives without refresh, tap marks read, menu and full swipe archive, all kept after refresh (fixed: mark/archive weren't being sent to Supabase) |
| U2 | Profile menu behind the avatar (uiarc `user-menu`): name, email, Settings, Log out; bottom sheet on phones | ✅ | Profile, Settings, Log out (Nia's wording kept); theme switch hidden (no dark mode yet) |
| U3 | Navbar search as uiarc `expanding-search`: icon that grows into a field, recent projects first, matches as you type; full-width on phones | ✅ | `src/components/nia/nav-search.tsx`. uiarc names map to Nia tokens in `globals.css`, motion in `src/components/arc/motion-tokens.ts`; `next.config.ts` keeps CSS modules out of the Tailwind loader |
| U4 | Active navbar tab pill fits its label ("Templates" was squeezed into a fixed 100px) | ✅ | On phones the active tab is its icon on the gold pill so all five tabs fit |
| R1 | References on a project: starts with an empty "add" card; upload images and videos; shown as a ring carousel (drag or swipe round, arrow keys, gentle press on hover); open any one full page to view or play | ⬜ | Part of Fix 11 (project sections). Carousel code supplied (Bencho lab ring); pictures come from the project's own uploads, never sample art. Needs storage for project files (BUILD_PLAN 3.2 `project_files`) |
| W1 | Set up your workspace on Home for new accounts: a step-by-step checklist (uiarc `stepper`) that remembers what was already filled in at sign-up and onboarding (name, username, photo, profession, workspace) and only asks for the rest | ⬜ | Stepper code supplied; steps to agree with Ika (Claude Design draft first) |
| C1 | uiarc `card` for "Suggested for you" under the main Templates cards, and for a new "Shared with you" row of projects others shared with me; "View" opens the full project | ✅ | Suggested for you (step 6) and Shared with you (Fix 8) |
| U5 | Phone and tablet navigation as Bencho's magnifying dock (MIT): glass bar fixed at the bottom with Home, Projects, Templates, Explore and Inbox (coming soon), magnifies under the finger or pointer, one travelling label; the NIA wordmark takes the tabs' place in the top bar | ✅ | `src/components/nia/magnifying-dock.tsx`, styles in `globals.css` (Bencho's names mapped to Nia tokens on the dock itself; Nia timings, no overshoot) |
| U6 | Phones and tablets: the NIA wordmark in the top bar becomes a borderless + that starts a new project (the bordered + stays on desktop) | ✅ | |
| T2 | Templates Index view: section titles (Workflows, Production Management & Operations, …, Coming soon) and template names instead of product codes | ✅ | Two per row on phones |
| H2 | Home: template cards use the same design as "Suggested for you" on Templates (uiarc cards) | ✅ | Ika, 2026-10-19. Stage under the name; Preview opens the template's preview |
| H3 | Home: Updates merge with Recent Activity into one list | ✅ | "Activity" (`src/components/home/activity-feed.tsx`): notifications (gold dot, swipe to mark read / archive) and project activity, newest first, live; a change that sent a notification shows once. Tested with two accounts |
| T5 | Templates: real controls instead of text boxes (date pickers, time, duration, number steppers, money, yes/no, choices, tags, people); values saved in a standard format for later autofill from voice memos and documents | 🔄 | Ika, 2026-10-19. Filming Notice done (v1.1): fields are `{ label, kind }` in template-schemas.json (choice, dateTimeRange, yesNo, phone, email; `engine/field-controls.tsx`, `engine/format.ts`), Title and Type split, the letter's [placeholders] fill from the answers. Tables done (step 7 part 2, `engine/table-view.tsx`): Crew Contact List, Shotlist, Equipment Rental Log, Continuity Log, Shot Logging Sheet, 3-Column AV Script, each column typed (role search, pick-lists, number steppers, dates where Date in can't precede Date out, durations as amount + unit, Use tick); phones get a card per row; tables in Markdown/Word/.txt. People fields done: `src/components/nia/assignees.tsx` (Bencho Assignees, adapted): type a name, @username or email, Nia profiles pop up (`find_people`: @username any user, exact email only, names only among collaborators), picking fills name/photo/role (Crew list Position ← role); people not on Nia added as typed. Used for Filming Notice Location Manager and Crew Contact List Name; Director/Writers/Stars on the project page come with P1. Duration is an amount + minutes/hours/days (seconds/minutes for clip lengths). Invoice done (step 7 part 3): money fields, Extended = Rate × QTY and Total Due work themselves out (can't be typed over), Currency choice (USD, EUR, GBP, ZAR, CAD, AUD) formats every amount, Terms pick-list, Prepared by is a people field, Mark paid stamps it and saves status `paid`; Add Tax waits (no tax field yet). Call Sheet done (step 7 part 4, v2.5): times from the time wheel, Director/Producer/Exec. Producer/1st AD and Cast are people fields, Sunrise / Sunset pair, Weather as condition pills + high temperature (°F/°C), Locations as cards, schedule Pages in eighths with a Total pages row, D/N pick-list, Cast ticks rows of Cast & Talent Calls (shown 01, 03), Location picks from the Locations answers. Send to Crew waits for Cast & Crew. Next: Editorial Shoot workflow (Ika's priority) |
| P1 | Project page from Figma 824:23124: cover, title, description left; Details / Manage tabs right; stacked on phones/tablets | ✅ | Ika, 2026-10-19. Details: Date, Duration (amount + minutes/hours/days), Director/Writers/Stars (people picker; names stored as text until Cast & Crew), Genres (pills, several), Behind the Production (document pills + Add document). Stills row removed (Ika: redundant with Files & references). Manage: actions, overview, documents (remove/delete), activity. Files & references full width below |
| S1 | Projects: "Shared with you" also lists projects opened through a view-only link (as well as email and in-app shares) | ✅ | Ika, 2026-10-19. Marked "Via link · shared by …", View opens the link; drops off when the link is turned off. Migration `20261026020000_link_shared_projects.sql` (run) |
| E1 | Explore: real films and series (e.g. Sinners) broken into assets (synopsis, credits, budget estimate, script link); "Start a project from this" as an AI proposal; poster row on Projects/Templates links in (Figma 824:23053) | ⬜ | Ika, 2026-10-19. Wikidata/Wikipedia first; no IMDb scraping; posters need a licence. Set up step by step with Ika |
| C2 | Generate a project cover from the project's description (wide, exactly the cover's 19:10), shown forming with Bencho's Generate; an AI draft you Apply | ⏸ | Ika, 2026-10-19: later, it costs money per picture. Ready: `src/components/nia/generate.tsx` (+ "Generate" in globals.css, FLOWER still a stub). Needs an image service (fal.ai FLUX makes exact 1520×800) and its key |
| H4 | Home "Start from a template": horizontal cards the width of the project cards (icon, name, stage under it); hover or tap previews on Home and closing stays on Home, only "Use this template" leaves; ordered by recently viewed, then Suggested for you | ✅ | Ika, 2026-10-19. `src/components/home/home-templates.tsx` (replaces H2's cards) |
| T6 | Templates that don't open in the editor yet are greyed out ("Coming soon", Use disabled, still previewable); working ones lead each row; suggestions (Suggested for you, phones' row, Home) offer only working templates, most recently viewed or used first | ✅ | Ika, 2026-10-19. `ready` on each gallery template (server), `works()` and `workingSuggestions()` |
| T7 | "Use this template" did nothing after opening a preview by clicking a card (closing the preview stepped Back after the trip to the editor); "+ → From Template" was switched off | ✅ | Ika, 2026-10-19. Use now replaces the preview in the history; From Template lists the working templates (recent first) and opens the chosen one. Filing it under the project comes with step 8 |
| P2 | Save templates to projects (build step 8): "Save to project" in the editor (pick a project you can edit or name a new one), Saved to / Open project / Move / Remove from project; Back returns to the project; project page Documents list with Add document (opens a template saved straight into the project) and remove | ✅ | Ika, 2026-10-19. Migration `20261025000000_documents_project_check.sql` (a document can only go into a project you can edit) |
| P3 | Upload files to a project and organise them: drag or choose, 50 MB each, private storage, progress per file (Bencho dropzone), sorted into References (stills, mood-board grid + viewer), Documents, Audio (player), Video; download and remove; live for everyone on the project. Reading files to autofill is parked (paid AI) | ✅ | Ika, 2026-10-19. Migrations `20261025010000_project_files.sql`, `20261025020000_project_files_remove.sql`. Tested with two accounts incl. outsiders refused |
| P4 | File tags (Reference, Raw file, Work in progress, Final asset, Brief & paperwork): tabs by tag, "Tag new files as" (Automatic by kind, or a set tag), change a file's tag from its menu; PDFs show their first page as the cover (pdf.js, at upload); Add document first asks: upload from your computer, or start from a template | ✅ | Ika, 2026-10-19. Migration `20261025030000_project_files_tags.sql`. Word/other documents show their file icon (no first-page picture yet) |
| A1 | Audit 2026-10-19 #1: `pilot_clients` (11 contacts, readable by any signed-in account) removed | ✅ | Ika ran `20261026000000_remove_pilot_clients.sql` |
| A2 | Audit #2: view-only people get a read-only document (controls locked but readable, "You can view this document", no Undo/Add row/Move/Remove) | ✅ | Ika, 2026-10-19 |
| A3 | Audit #3: Your drafts on Templates (documents not in a project), Delete document in the editor and on the project's list (maker or project owner) | ✅ | Ika, 2026-10-19 |
| A8 | Free-plan document rules (one of each template, 5 per project) and the file Archive (restore, delete for good) | ✅ | Migration run by Ika; tested: database refuses a second Call Sheet / sixth document / moving one in; screens show 5 of 5, Already in this project, Already has an Invoice; Archive, Undo, Restore, Delete for good (stored file removed) |
| A4 | Audit #4: branded "We couldn't find that" pages (inside the app with the navbar, and outside), with a way back. The status stays 200 once a page has started streaming; Next.js marks it noindex (documented behaviour) | ✅ | |
| A5 | Audit #5: the project title is the page's main heading | ✅ | |
| A6 | Audit #6: Home Browse templates works; Import files (pick a project, drop files); onboarding done says Go to Home / Explore templates; project's Export row became Download documents | ✅ | |
| A9 | Audit #9: Activity records documents added/removed/deleted and uploads ("uploaded 3 files to …", one line per person per 10 min); collaborators get Home updates for them | ✅ | Migration `20261026010000_activity_documents_files.sql` (run) |
| A12 | Audit #12: New project form takes files (optional): briefs, scripts, stills, voice memos; they upload into the project once it's created, tagged automatically, PDFs with their first-page cover | ✅ | Ika's earlier request (upload under new project setup) |
| A14 | Audit #14: navbar search finds projects, documents (yours and those in projects you can open, "In …" or "Draft") and every live template (working ones open the editor, the rest their preview). People come with Cast & Crew | ✅ | |
| A15 | Audit #15: BUILD_PLAN ticked where finished (2.1, 3.4, 3.7); what keeps the others open is listed in CLAUDE.md Progress | ✅ | |
| H1 | Home: the template row links to the real templates (opens each one's preview on the Templates page) | ✅ | Names and icons come from the manifest; "Coming soon" tag removed |
| U7 | Phones and tablets: search is a field filling the top bar; the + is a round button; both with a silver gradient rim on a white fill (`glass-silver`) | ✅ | Desktop unchanged |
| T3 | Templates on phones (after Apple Music): suggested templates as smaller large cards with the next peeking in; every template by category as rows of square gradient cards (› shows the whole category); same category rows on desktop | ✅ | Gradients sampled from grainient.supply freebies (commercial use allowed) and rebuilt as CSS tokens `--grain-1…12` with a grain overlay; no image files shipped |
| T4 | Compact and Index views retired from the Templates page | ✅ | Kept in the component library, section 31 |
| G1 | Google sign-in says "continue to nvgmkyvowtmdjwnfucsn.supabase.co"; should say "Nia Operating System" | ⏸ | Ika: Google Auth Platform → Branding (app name, logo, home page, privacy page) and brand verification. Showing the name instead of the Supabase address also needs Google to see a domain you own, i.e. a Supabase custom domain (paid add-on), e.g. `auth.niatechnologies.co` |
| 9 | Templates gallery: search with suggestions + results view | ✅ | Build step 4 of T |
| 10 | Template 01 opens the project launcher | ⬜ | Now build step 8 of T |
| 10b | Template detail pop-up (like Storyflow's) | ✅ | Build step 5 of T |
| 11 | Project sections (add/edit/delete), incl. References with a gallery view | ⏸ | BUILD_PLAN 3.2; Claude Design first |
| 12 | Project tabs (two projects open at once) | ⏸ | BUILD_PLAN 3.3; Claude Design first |
| 13 | Editorial Shoot workflow (map + steps) with collaboration | ⬜ | After 10 and 11 |
| 14 | Review the build history for missed features/fixes and schedule them | ⬜ | Fixed 2026-10-21: switched-off share link (now says "This link is off"; status stays 200 because the page streams), calendar range band. Still: plan boxes 1.3–2.5 need final checks; test scripts to move into the repo |
| G2 | Find which Google account owns the Google sign-in setup (needed for G1) | ⏸ | Supabase → Authentication → Sign In / Providers → Google shows the Client ID (ends in `.apps.googleusercontent.com`). Sign in to console.cloud.google.com with each Google account you use → APIs & Services → Credentials, and look for that Client ID. The account that has it owns the setup |
| F1 | Fonts: only the app's own font (Geist) everywhere — no serif (Instrument Serif italic) and no all-caps monospace labels; sentence case instead | ✅ | Done across the app and CLAUDE.md. Kept for Ika to decide: the screenplay preview's Courier capitals (industry format, content not labels); component-library sample pages unchanged |
| M1 | Phones: Home slid sideways (long Activity lines widened the page); document panel with a long project name; Call Sheet preview chips; stills' Download / Archive needed hover (now in the picture viewer on phones); "Shot #" header; Home template row scrollbar removed | ✅ | Checked at 320, 375 and 768 across Home, Projects, a project (Details, Manage, Add document), New project, template previews, every working template and a saved document |
| D1 | Download PDF saves a real PDF straight away instead of opening the print screen (Ika's feedback) | ✅ | Built in the browser from the same data as Word (`toPdf` in `engine/export.ts`, jsPDF 4.2.1 + autotable, Geist from `public/fonts`), US Letter, "Generated by Nia" and page numbers on every page. Print stays in the toolbar |
| D2 | Nia branding on downloaded files; Pro removes it or replaces it with the user's own logo (Ika's idea) | ⏸ | Free downloads already carry "Generated by Nia · version" (PDF, Word, Markdown, .txt). Next: the Nia mark in the PDF footer (Claude Design), then the Pro plan gate (not built yet) for remove / own logo |
| E2 | Explore "Coming soon" screen from Ika's Claude Design (ExploreSoon): ring of stills around a frosted panel, Notify me | 🔄 | Built at `/explore` (Explore tab and dock icon now open it). Adapted: Geist, "Coming soon" in sentence case, still gold dot (no pulse), ring turns only with the pointer or a finger (no loop), Ika's sign-in stills. Notify me saves to `feature_waitlist`: **Ika runs `20261027000000_feature_waitlist.sql`**. "Preview Explore" waits for the Explore library design |

### Done before the tracker

- Favicon and app icons from the Nia logo
- Fix 1 code and email templates pushed (8bb6e52); waiting on Ika to paste the templates into Supabase

- Templates gallery slice 1 (showcase + compact views, stage filters, family shelves, build-thumbs) — 7c2e348
