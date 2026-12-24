# Nia OS — BUILD_PLAN.md

Instructions for Claude Code. Ika (the owner) is new to coding. Follow this file exactly.

## How to work

- Do **one unchecked step at a time**, top to bottom. Never skip ahead or combine steps.
- For each step:
  1. Explain your plan in plain English (what you'll build, files and Supabase tables touched). **Wait for Ika's OK.**
  2. Build the UI with sample data, matching the Figma frame(s) exactly. Use the Figma MCP (`get_design_context`, `get_screenshot`, `get_variable_defs`).
  3. Run the **Design check** (below). Fix anything that fails.
  4. Connect to Supabase so the data really saves and loads.
  5. Run the **Standard checks** (below) plus the step's own checks. Tell Ika how to verify each one.
  6. Tick the step's box in this file, update the Progress section of CLAUDE.md, commit with a clear message, push, and **stop**.
- Steps marked ★ need a Claude Design exploration first. If Ika hasn't confirmed the chosen direction is in Figma, **stop and ask**.
- **Figma is the source of truth.** If a step needs anything that isn't in Figma (a new screen, state, component, empty state or flow), do not invent it in code. Stop, describe exactly what's missing and why it's needed, and ask Ika to design it in Claude Design and reconcile it back into Figma first. Then build from the Figma frame.
- Never restyle existing Figma designs. Improvements come back through Figma, not through code.
- If something fails twice, stop, explain the problem simply, and offer to revert to the last commit.
- Explain everything simply. No jargon without a one-line explanation.

## Figma

File: https://www.figma.com/design/jaF49U0T0DQ5lNB6h4wJvp/Nia-Technologies-Inc.
Frame links: append `?node-id=` plus the node number, e.g. `?node-id=1104-43`.
Developer handoff board (ordered by user journey): node `796-7730`. If a step names a screen but no node, find it in that board and confirm the node with Ika before building.

## Stack

Next.js (App Router) + TypeScript + Tailwind + shadcn/ui, Supabase (Postgres, Auth, Storage, Realtime), Vercel, GitHub. Animations with Framer Motion (`framer-motion`). Icons: Lucide only.

## Product rules (apply to every screen)

1. **AI proposes, the producer decides.** AI output is always a proposal card (Apply / Modify / Dismiss). AI-drafted content shows a small gold "AI draft" marker until approved. Never change user data without Apply.
2. **Deep modules, one obvious action.** Modules: Projects, Documents, People & Places, Schedule, Copilot. Each screen has one primary action.
3. **Purpose test.** Every element must serve a production job. If not, ask Ika before adding it.
4. **Design it twice** for ★ screens (done by Ika in Claude Design before the step).
5. **Visual, but quiet.** Imagery comes from the user's own work (covers, stills, moodboards). Motion only confirms an action or shows where something went.
6. **Production language.** Use the words crews use: project, call sheet, shoot day, crew, call time, wrap. Never: payload, token, manifest, asset locker, workspace (except the team account), "Intelligent Core".
7. **Errors out of existence.** Prevent mistakes (e.g. double-booking) instead of showing error messages afterward.

## Design rules

- Colors, fonts, radii, spacing and motion come **only** from theme variables. Never hard-code a hex value or pixel size in a page.
- Brand: Obsidian `#0A0908`, Aged Gold `#8A7A52` (single accent, active states only), Geist (UI), Instrument Serif italic (accent headings only). If Figma disagrees, ask Ika.
- Build from `src/components/ui` (shadcn) and `src/components/nia` (Nia components). New looks = new **variants**, not one-off styles.
- Keep shadcn focus rings and keyboard behavior.
- Motion tokens: `fast` 150ms (taps, hovers), `base` 250ms (panels, modals), `slow` 400ms (page changes). Ease-out on enter. No looping animations. Respect `prefers-reduced-motion`.
- Only these animate: modal/panel open-close, the "saved" tick, cards settling after drag, the highlight of Copilot changes after Apply, onboarding slides.

## Data rules

- Every table has Row Level Security: users only see rows in workspaces they belong to.
- Deletes are soft (`deleted_at`). Nothing is erased immediately.
- Secret keys live only in `.env.local` and Vercel environment variables. Never in code, never sent to the browser.
- Schema changes are migration files, explained to Ika before running.

## Design check (every step)

- [ ] Matches the Figma frame (spacing, type, color) at desktop width
- [ ] Works at phone width (375px)
- [ ] One obvious primary action
- [ ] Production language only
- [ ] Every image and animation has a job
- [ ] Empty, loading and error states exist and use production language

## Standard checks (every step)

- [ ] Refresh: data is still there
- [ ] Log out and back in: data is still there
- [ ] A second test account cannot see or open the first account's data (try the URL directly)
- [ ] Works on the live Vercel site, not just localhost
- [ ] No errors in the browser console

---

## Milestone 0 — Foundations

- [x] **0.1 CLAUDE.md.** Create/refresh CLAUDE.md: product summary (Nia OS, an AI-enabled content production operating system for creative professionals), the stack, the Product, Design and Data rules above (short form), a pointer to this file, and a Progress section listing Milestones 0–6.
- [x] **0.2 Theme.** Map brand colors, Geist + Instrument Serif, radii and spacing onto the shadcn theme variables in `globals.css`. Show Ika a table of Figma style → variable before applying. Add the motion tokens.
- [x] **0.3 Base components.** `npx shadcn@latest add` button, input, dialog, dropdown-menu, badge, card, tabs, table, avatar, toggle-group, select, sonner, sheet, tooltip. Add variants: Button `pill` (44px, fully rounded, default), Badge `confirmed / pending / on-hold / wrapped / cancelled`.
- [x] **0.4 Nia components** in `src/components/nia`: Navbar, StatusBadge, EmptyState (slot for an illustration), DocumentHeader (Back, PREVIEW, Ready to Export, Download PDF), ProjectCard (16:9 cover image, title, production-type chip, next shoot date; gradient fallback from project color; 1.02 hover lift at `fast`), TemplateCard (miniature document preview), ProposalCard (AI draft marker, Apply / Modify / Dismiss), SavedIndicator ("All changes saved ✓" with tick animation).
- [x] **0.5 Component gallery.** A `/dev/components` page showing every component and variant, for side-by-side comparison with Figma. Hide it in production.
- [x] **0.6 Connect services.** Confirm Supabase URL Configuration (Site URL = Vercel URL; redirect URLs include `http://localhost:3000` and the Vercel URL) and Vercel environment variables. Walk Ika through each screen. Check: live site loads.

## Milestone 1 — Accounts

- [x] **1.1 Auth layout + Log in + Sign up.** Shared AuthLayout (hero image left, form right, footer). Nodes `1104-43`, `796-16082`. Use Ika's own photography for the hero (ask her for files; placeholder until then). UI only.
- [x] **1.2 Password recovery.** Forgot password `1021-1844`, Check your email `1021-1895`, New password `1021-1866`. UI only.
- [ ] **1.3 Make auth real.** Supabase Auth: email/password, Google, password reset. Tables `profiles`, `workspaces`, `workspace_members` with RLS (create a profile and a personal workspace on sign up). New users → `/onboarding`; returning users → `/home`; logged-out users on app pages → `/login`. Check: reset email arrives and its link works on the live site.
- [ ] **1.4 Onboarding (5 steps).** One flow at `/onboarding` with a shared step component; save each answer as they go. Steps: Username `1023-30` (live availability check), Profile photo `1023-63` (Storage bucket `avatars`, max 5MB), Profession `1023-86` (store it; it decides solo vs crew mode later), Workspace `1023-185`, then "What you can do" `1023-219` as 3–4 swipeable slides, ending at All set `1023-262`. Ask "How did you hear" (`1114-115`) as a single optional tap on the last screen. Hide Import profile and Follow creators (after beta).

## Milestone 2 — Projects

- [x] **2.1 App shell.** Navbar on every signed-in page (Home, Projects, Templates, Inbox; Explore shows "Coming soon"), search bar (UI only for now), + button, profile menu with Log out. Reference `1021-754`.
- [ ] **2.2 ★ Projects list + New Project.** Grid of ProjectCards, search and sort, empty state with illustration slot. New Project modal: Blank or From Template (template option disabled until Milestone 3), name, description, production type (Film, TV Series, Short Film, Documentary, Music Video, Commercial, Interview, Behind the Scenes, Photo Shoot, Live Event), genre, cover image. Tables `projects`, `activity` with RLS. Storage bucket `project-files`.
- [ ] **2.3 ★ Project page.** Reference `722-31111` and the filled project frames. Cover image header, inline-editable title/description/Production Info (auto-save + SavedIndicator), Documents list (empty until Milestone 3), Team Members, Recent Activity, actions (Edit, Delete → soft delete). Every change writes one `activity` row.
- [ ] **2.4 Reference board.** (Moved into 3.2 as the References section.) Project References: drag-and-drop upload; tabs Stills / Documents / Audio / Video; stills shown as a visual masonry board; file detail panel. Table `project_files`. Max 50MB per file.
- [ ] **2.5 ★ Home.** Welcome line, **Next shoot** hero card (shows "Plan your first shoot" until Milestone 4), **Needs you** list, Recent Projects (ProjectCards), Recent Activity, Quick Actions. "Complete your profile" shows once as a dialog, then as a small Home card. Do not build the old four stat cards.

## Milestone 3 — Documents

- [ ] **3.1 ★ Template gallery.** Built from `TEMPLATE_THUMBNAILS.md` (Sections 7, 8, 8b), `src/data/templates.manifest.json` (the catalogue) and `design/prototypes/CDWorkspace.html` (visual reference). `/templates`: `build-thumbs` script (`npm run thumbs`), Showcase view (featured row of large TemplateCards: label · title · stage, 16:11 artwork, mini map on workflow templates) and Compact view (one shelf per colour family), stage filter chips, and search with suggestions ranked by a separate `rankTemplates` function. Family gradients stand in until a thumbnail exists; family colours are artwork only (UI stays Obsidian/gold). Templates not built yet show "Coming soon" and can't be opened. Template 01 (Editorial Shoot) opens the project launcher (add to an existing project or start a new one).
- [ ] **3.2 ★ Project sections.** A project is made of sections added from templates (References, Call Sheet, Shotlist, Team, Notes…). Table `project_sections` (project, type, title, position, content JSON, `deleted_at`) with RLS; add, rename, reorder and delete one section without touching the rest (deletes are soft and can be undone). One section editor renders any document template from JSON, with auto-save and SavedIndicator (this was the document engine). The References section takes images, video, documents and audio (Table `project_files`, 50MB per file; replaces 2.4). Proof: Call Sheet, Shotlist, GRWM and References can each be added, edited, auto-saved, reopened and removed. Designed in Claude Design first. Later (Milestone 5): upload a brief (PDF, DOCX or Markdown) and Copilot proposes project details and sections to Apply, Modify or Dismiss.
- [ ] **3.3 Project tabs.** Keep more than one project open and switch between them with tabs; tabs survive a refresh. Designed in Claude Design first.
- [x] **3.4 PDF export.** A clean print layout and Download PDF for any document.
- [ ] **3.5 Batch A — Shoot day:** Call Sheet – Detailed, Crew Contact List, Shooting Schedule. Data only, no new pages.
- [ ] **3.6 Batch B — Pre-production:** Script Breakdown, 3-Column AV Script, Storyboard – 9 Frame, Series Bible, Casting Deck, Production Budget.
- [x] **3.7 Batch C — On set & wrap:** Continuity Log, Shot Logging Sheet, Equipment Rental Log, Filming Notice, Invoice.
- [ ] **3.8 Batch D — Strategy:** Content Production Guideline, Press Junket Brief, Talent Roster Report, Production Budget Framework.
- [ ] **3.9 Batch E — UGC & Social:** Explainer, Skit, Product Review, Day in My Life, Tutorial, Haul, Storytime, Recipe, Workout, Room Tour, Q&A, Challenge/Trend.
- [ ] **3.10 Solo vs crew.** Use the profession from onboarding: solo creators see UGC templates first and no Cast & Crew/Locations tabs; crews see everything. Ika can switch it in the profile menu.

## Milestone 4 — Shoot day

- [ ] **4.1 Cast & Crew.** Directory (List/Grid, filters Department / Role Type / Status, totals), Add/Edit Person dialog, profile sheet (contact, agent, bio, weekly availability, episodes). Table `people` with RLS. StatusBadge changes save instantly.
- [ ] **4.2 Locations.** Set, Parking, Nearest Hospital, Base Camp, Catering; add with address, Google Maps link, photos (shown as image cards), notes. Table `locations`.
- [ ] **4.3 Schedule + calendar.** Month / Week / Day views, New Production Event dialog. Table `events`. **Prevent double-booking:** you cannot assign a person who is marked unavailable or already booked at that time (the option is disabled with a short reason).
- [ ] **4.4 ★ Connected call sheet.** Call Sheet and Call Sheet – Detailed pull cast, crew, locations and schedule live from the tables (no retyping). Call times are worked out from the schedule; Adjust Call Time dialog updates the source. Weather and sunrise are typed fields for now.
- [ ] **4.5 ★ Shoot Day view (new screen).** Phone-first `/projects/[id]/today`: call time, location with map link, weather, next scene, who's confirmed/arrived, emergency contacts. Very large type, high contrast, details one tap away. Ika designs this in Claude Design first.
- [ ] **4.6 Breakdown details.** Scene detail, Props Breakdown, Makeup & Hair Breakdown, built on the document engine and linked to `people`.
- [ ] **4.7 Home goes live.** Next shoot card, Needs you list and Upcoming Schedule read real data.
- [ ] **4.8 ★ Gear.** Basic first (Ika, 2026-12-14: "very, very basic"): a Gear tab after Crew & talent, lines grouped by department with category, quantity and Remove; Add gear browses Nia's catalogue by department, searches (team kit first) or adds a typed name. Viewers read only; search finds projects by their gear. Done 2026-12-14. Shelved for later (`docs/GEAR_SPEC.md`): status and Mark booked / packed / returned, the `/projects/[id]/gear` page and side panel, paste a list, kit details, product pictures (Commons search and brand emails in `docs/GEAR_IMAGE_PERMISSIONS.md`), no double-booking (needs 4.3's shoot days).

## Milestone 5 — Copilot

Rewritten 2026-12-24 (Ika). AI runs on the workspace's own Claude, OpenAI or Gemini account
(Settings → Integrations, decisions 2026-12-15), never a Nia key. One engine does every AI job:
read the project, ask the connected model, check the answer, save it as an "AI draft", change
nothing until Apply. It starts from the meeting suggestions that already work
(`src/features/meetings/propose.ts`, `apply.ts`). Single buttons in existing screens come before
the chat. If plain code can do a job (clashes, resizing, PDFs, zips), it stays code: free and
instant. AI only reads and writes words. Not in this milestone: picture, video or 3D generation
(C2 is paused for cost), AI runs in parallel, and connecting Canva or Blender.

- [ ] **5.1 One proposal engine.** Move the meetings flow into `src/features/ai/`: a server-only
  function that takes a job (what to read, what kinds of change it may suggest), calls the
  workspace's connected model with a fixed answer shape, checks every suggestion, and saves
  them as AI drafts. A shared ProposalCard shows them (gold "AI draft" marker, Apply / Modify /
  Dismiss); after Apply the changed part highlights briefly. Only editors can ask or apply
  (database rules). With no AI account the owner sees "Connect an AI account" and others are
  asked to tell the owner. Proof: meeting suggestions work exactly as before, now through the
  engine; tests for the checks.
- [ ] **5.2 What Nia knows about a project.** One function gathers the project's details,
  milestones, cast and crew, documents, references, final assets and linked Explore titles,
  read as the signed-in person, and trimmed to fit. Every AI job reads from it, so nobody
  re-explains the project. Proof: a test project's summary contains each part, and a viewer's
  summary holds nothing they can't already see.
- [ ] **5.3 Panels you can drag.** Designed in Claude Design first, then Figma. The right panel
  (`SidePanel`: template, project and meeting previews) and the new left panel (5.7) get a
  drag edge. Dragging resizes smoothly; past a point near the edge of the screen the panel
  closes, and past a point near the far side it fills the page (the same as Expand). When the
  edge is pointed at, focused or dragged, a thin Nia Blue line shows. The width is remembered;
  double-click the edge to reset it. Keyboard: the edge is focusable, arrow keys resize, Enter
  opens or closes. The page beside a panel leaves room for it. Motion from `src/lib/motion.ts`,
  none under reduced motion. Desktop only; phones and tablets keep their own pop-up or page.
  Proof: tried by hand in a browser with both panels open.
- [ ] **5.4 Draft a call sheet or shot list.** One button in the document editor for Call Sheet
  and Shotlist: the engine fills the document from the project (crew, dates, locations,
  references) as a proposal. Proof: a draft on a test project, applied and reopened.
- [ ] **5.5 Start from a brief.** Upload a brief (PDF, DOCX or Markdown, read the same way as
  meeting notes, `read-file.ts`) on a new or existing project; the engine proposes project
  details, milestones and documents to add. Ties to BR1.
- [ ] **5.6 Start a project from an Explore title.** On a title: "Start a project from this"
  proposes a project with a shot list and references built from its press kit and stills, linked
  and never copied (E1, FB9).
- [ ] **5.7 ★ AI panel.** A chat panel on the left of the page, like Ivy's chat beside the board,
  built in the right panel's format and structure (`SidePanel`: header with tools, Expand and
  Close, border, Escape closes) and dragged as in 5.3. Opened from one button; Chat only (no
  Feed tab). The beUI Prompt Input (`npx shadcn add @beui/prompt-input`) with a Nia Blue focus
  ring, and a model picker limited to the workspace's connected account. It knows the page
  that's open and what's selected (the project, the open document, files picked in a gallery),
  so nothing gets uploaded or explained again. It answers questions about the project,
  production and Nia, and refuses anything else. Asked for a change, it runs the same jobs as
  5.4–5.6 and answers with ProposalCards; it never changes anything itself. Replies stream.
  Table `copilot_messages` (workspace, project, person, role, text, proposals, `deleted_at`)
  with RLS: people see only their own conversations, in workspaces they belong to. Proof:
  ask, get a proposal, apply it, refresh, and the conversation is still there; a second
  account can't read it.
- [ ] **5.8 House rules.** A short text per workspace (tone, usual clients, preferred formats,
  names to spell a certain way) in Settings, sent with every AI request so each one builds on
  the last. Later this becomes part of the brand kit (B18).
- [ ] **5.9 Conflict warnings.** Plain code (not AI) checks for overlapping events and missing
  call times; show them in Home's Needs you list.

## Milestone 6 — Share & launch

- [ ] **6.1 Share.** Share dialog (invite by email, Can view / Can edit, people with access, create link, allow duplicate). Table `shares`. Links use long random tokens, can be revoked, and open a read-only page that masks phone numbers and emails. Confirmation copy: "Link ready. Anyone with it can view." Add Open Graph tags for WhatsApp/iMessage previews. Send to Crew from a call sheet. Email via Resend (key in env only).
- [ ] **6.2 Inbox.** All / Unread / Mentions, Messages, Shared with you, notifications (invites with Accept / Decline, mentions, call time changes). Tables `messages`, `notifications`. Supabase Realtime.
- [ ] **6.3 Essential settings.** Profile, Notifications (email, weekly digest), Security (change password, two-factor via Supabase MFA), AI Assistant (communication style, suggestions on/off). Everything else in Settings shows "Coming soon".
- [ ] **6.4 Search.** ⌘K and the navbar search across projects, documents, templates and people the user can access.
- [ ] **6.5 Trash and Archive.** Restore / delete permanently; scheduled clean-up after 30 days (Trash) and 90 days (Archive).
- [ ] **6.6 Wrap moment.** When a project is marked wrapped: a summary card with the cover image, days shot, scenes and crew count, shareable as an image.
- [ ] **6.7 Launch checks.** Separate Supabase project for development; error tracking (Sentry) and Vercel Analytics; Privacy Policy and Terms pages linked from sign up (Ika provides the reviewed text); a full security review of every RLS policy and API route, reported to Ika in plain English.

## Milestone 7 — PR (NiaPR)

The PR surface has its own step list: **[docs/PR_BUILD_PLAN.md](docs/PR_BUILD_PLAN.md)** (P1 to P6), broken down from the "NiaPR — rebuild plan" doc. Same way of working as above: one unchecked step at a time, plan first, wait for Ika's OK. Work on it when Ika asks for the next PR step.

## After the beta (do not build yet)

Explore and community, Follow creators, Import profile (IMDb, LinkedIn, Vimeo), connected apps, developer API and webhooks, encryption/NDA/watermark settings, login history, live co-editing, automatic weather, desktop app (Tauri), bespoke icon set.
