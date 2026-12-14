# Project Recaps: design exploration (shelved)

Social feature: export a graphic summary of a project when it wraps. Status: 20 designs done, build not started (shelved 2026-11-27).

- **Live canvas:** https://claude.ai/artifact/2VddzoBWx3gscXFt1rVTnk (the source of truth for how each design looks, with notes on data sources, export rules and the build plan)
- **Files here:** `canvas.json` (layout and notes), `Main.dc.html` plus `02`–`20-*.dc.html` (one design each, in the canvas's Design Component format, not React), `stills/` (images cropped from reels)

Rule for the build: recaps use only data Nia already stores (project details, crew, schedule, call sheets, shotlist, shot log, budget, references, #comments, press kit, production notes). All numbers in these designs are sample data for a fictional project, "Night Ride".

**Before building, bring the designs in line with the brand rules in CLAUDE.md.** These explorations use Instrument Serif, all-caps DM Mono labels, a multicolour palette and `#0A0908` on the credits roll, and the brand rules forbid all four. Decide with Ika whether shared graphics follow the interface rules (Geist, sentence case, greys plus Nia Blue) or get their own export palette. Then reconcile the chosen designs into Figma.

Next step when this resumes: pick 3–5 designs, then build `getProjectRecap(projectId)` → layout components → PNG/PDF export → share sheet.
