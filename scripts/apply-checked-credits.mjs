// Adds the hand-checked cast and crew in scripts/explore-credits-checked.json to Explore's credits
// (film-credits.json, film-people.json): people Wikidata doesn't list on a title yet (2026-12-23:
// Sive Mabuya found nothing on Explore). Safe to run again: someone already on a title is left as
// they are. Rows are marked `from: "checked"`. build-explore-credits.mjs runs it after every
// build, after Wikidata and TMDB; on its own:
//   node scripts/apply-checked-credits.mjs
import { readFile, writeFile } from "node:fs/promises";

const CHECKED = "scripts/explore-credits-checked.json";
const CREDITS = "src/features/explore/film-credits.json";
const PEOPLE = "src/features/explore/film-people.json";

export async function applyCheckedCredits() {
  const checked = JSON.parse(await readFile(CHECKED, "utf8"));
  const credits = JSON.parse(await readFile(CREDITS, "utf8"));
  const people = JSON.parse(await readFile(PEOPLE, "utf8"));
  let added = 0;
  for (const [id, p] of Object.entries(checked.people)) people[id] = { ...people[id], name: p.name };
  for (const [slug, rows] of Object.entries(checked.credits)) {
    const entry = (credits[slug] ??= { qid: null, people: [] });
    for (const row of rows) {
      if (entry.people.some((r) => r.id === row.id)) continue;
      // Cast joins the end of the cast, before the crew.
      const at = row.role === "Cast" ? entry.people.findLastIndex((r) => r.role.split(", ").includes("Cast")) + 1 : entry.people.length;
      entry.people.splice(at, 0, { id: row.id, role: row.role, ...(row.character ? { character: row.character } : {}), from: "checked" });
      added += 1;
    }
  }
  const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(CREDITS, JSON.stringify(sorted(credits), null, 1) + "\n");
  await writeFile(PEOPLE, JSON.stringify(sorted(people), null, 1) + "\n");
  console.log(`checked credits: ${added} added`);
}

if (import.meta.url === `file://${process.argv[1]}`) await applyCheckedCredits();
