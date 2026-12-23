// Explore's films and series for the credits scripts (build-explore-credits.mjs,
// add-tmdb-credits.mjs): the library's titles and the press-kit films (`film-<id>`). Press-kit
// films have no name here (null), so they are found by their IMDb id or Wikipedia page only.
import { readFile } from "node:fs/promises";

export async function exploreTitles() {
  const library = JSON.parse(await readFile("src/features/explore/made-in-africa.json", "utf8"));
  const titles = library.titles.map((t) => ({ slug: t.slug, title: t.title, year: t.year, series: /series/i.test(t.type), imdb: t.imdb_id ?? null, wikipedia: null }));
  const filmSource = await readFile("src/components/explore/film-details.ts", "utf8");
  const consts = Object.fromEntries([...filmSource.matchAll(/^const ([A-Z_]+): FilmDetails = \{([\s\S]*?)^\};/gm)].map((m) => [m[1], m[2]]));
  const filmBlock = filmSource.slice(filmSource.indexOf("export const FILM_DETAILS"));
  for (const m of filmBlock.matchAll(/^ {2}("?[a-z0-9-]+"?): (?:\{([\s\S]*?)^ {2}\}|([A-Z_]+)),$/gm)) {
    const body = m[2] ?? consts[m[3]] ?? "";
    const id = m[1].replaceAll('"', "");
    titles.push({
      slug: `film-${id}`,
      title: null,
      year: Number(body.match(/year: (\d{4})/)?.[1]) || null,
      series: /kind: "[^"]*series/i.test(body),
      imdb: body.match(/imdb: "(tt\d+)"/)?.[1] ?? null,
      wikipedia: body.match(/wikipedia: "([^"]+)"/)?.[1] ?? null,
    });
  }
  return titles;
}
