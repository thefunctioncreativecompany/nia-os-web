// Everyone credited on Explore, for person pages: creator films' people (people.ts, from captions)
// and films' and series' cast and crew (film-people.ts, from Wikidata). Server only.

import { creatorFilms } from "./creators";
import { castAndCrew, personCredits, personKey, type CastCrewMember } from "./people";
import { filmCastAndCrew, filmCreditSlugs, filmPerson, type CommonsPhoto } from "./film-people";
import { exploreItem } from "./items";

export type Person = {
  key: string;
  name: string;
  handle: string | null;
  /** A free photo from Wikimedia Commons (film people), with its credit. */
  photo: CommonsPhoto | null;
  /** Where the credits come from. */
  source: "caption" | "wikidata";
  /** For film people: the databases their credits come from (none when checked by hand). */
  sources: ("wikidata" | "tmdb")[];
  /** Their roles, most frequent first ("Director", "DOP"). */
  roles: string[];
  films: { slug: string; title: string; role: string }[];
};

type RowMember = CastCrewMember;

// The titles whose credits count, each once. A few titles are both an older press-kit film
// (`film-the-queens-gambit`) and a full Explore title (`the-queens-gambit`), with credits under
// both, so their people showed it twice ("Films 2" on Anya Taylor-Joy, 2026-11-28). The full
// title wins, as it does in search.
let creditedSlugs: string[] | null = null;
function credited() {
  if (creditedSlugs) return creditedSlugs;
  const all = new Set(filmCreditSlugs().filter((slug) => exploreItem(slug)));
  creditedSlugs = [...all].filter((slug) => !(slug.startsWith("film-") && all.has(slug.slice(5))));
  return creditedSlugs;
}

// Each Explore item's row, by slug: creator films and titles alike.
let rows: Map<string, RowMember[]> | null = null;
function allRows() {
  if (rows) return rows;
  rows = new Map();
  for (const film of creatorFilms) rows.set(film.slug, castAndCrew(film));
  for (const slug of credited()) rows.set(slug, filmCastAndCrew(slug));
  return rows;
}

let people: Map<string, Person> | null = null;
function allPeople() {
  if (people) return people;
  people = new Map();
  for (const film of creatorFilms) {
    for (const m of castAndCrew(film)) {
      const credit = personCredits(film).find((c) => personKey(c) === m.key);
      const p = people.get(m.key) ?? { key: m.key, name: m.name, handle: credit?.handle ?? null, photo: null, source: "caption" as const, sources: [], roles: [], films: [] };
      p.films.push({ slug: film.slug, title: film.title, role: m.role });
      people.set(m.key, p);
    }
  }
  for (const slug of credited()) {
    const item = exploreItem(slug)!;
    for (const m of filmCastAndCrew(slug)) {
      const p = people.get(m.key) ?? { key: m.key, name: m.name, handle: null, photo: filmPerson(m.wikidata)?.photo ?? null, source: "wikidata" as const, sources: [], roles: [], films: [] };
      p.films.push({ slug, title: item.title, role: m.role });
      if (m.from !== "checked" && !p.sources.includes(m.from)) p.sources.push(m.from);
      people.set(m.key, p);
    }
  }
  for (const p of people.values()) {
    const count = new Map<string, number>();
    for (const f of p.films) for (const r of rolesOn(f.slug, p.key)) count.set(r, (count.get(r) ?? 0) + 1);
    p.roles = [...count.entries()].toSorted((a, b) => b[1] - a[1]).map(([r]) => r);
  }
  return people;
}

// Their standard roles on one film or title ("Cast" reads "Actor" on a person's page).
const rolesOn = (slug: string, key: string) => (allRows().get(slug)?.find((x) => x.key === key)?.roles ?? []).map((r) => (r === "Cast" ? "Actor" : r));

export const findPerson = (key: string): Person | null => allPeople().get(key.toLowerCase()) ?? null;

/** Creator films' people, drawn once at build; film people's pages are drawn on first visit. */
export const creatorPeopleKeys = () => [...new Set(creatorFilms.flatMap((f) => castAndCrew(f).map((m) => m.key)))];

/** Everyone they've made films with on Explore, most shared films first. */
export function workedWith(person: Person, limit = 16): RowMember[] {
  const shared = new Map<string, RowMember & { n: number }>();
  for (const f of person.films) {
    for (const m of allRows().get(f.slug) ?? []) {
      if (m.key === person.key) continue;
      const hit = shared.get(m.key);
      if (hit) hit.n += 1;
      else shared.set(m.key, { ...m, n: 1 });
    }
  }
  return [...shared.values()].toSorted((a, b) => b.n - a.n || a.rank - b.rank).slice(0, limit).map(({ n: _n, ...m }) => m);
}

/**
 * People credited on at least `min` things on Explore, most credits first (Ika, 2026-11-10: the
 * By cast & crew row). Each as the row shows them: their most frequent role, their page, and
 * their Commons photo where there is one, with how many things they're credited on.
 */
export function featuredPeople(min = 3, limit = Infinity) {
  return [...allPeople().values()]
    .map((p) => ({ p, n: new Set(p.films.map((f) => f.slug)).size }))
    .filter((x) => x.n >= min)
    .toSorted((a, b) => b.n - a.n || Number(!!b.p.photo) - Number(!!a.p.photo) || a.p.name.localeCompare(b.p.name))
    .slice(0, limit)
    .map(({ p, n }) => ({ key: p.key, name: p.name, role: p.roles[0] ?? "", href: `/explore/person/${encodeURIComponent(p.key)}`, photo: p.photo?.src ?? null, credits: n }));
}

export type PersonSearchEntry = { key: string; name: string; role: string; href: string; photo: string | null; count: number };

/** Everyone credited on Explore, for Explore search (name-search.ts): their main role, their page,
 * their photo and how many things they're credited on. */
let searchEntries: PersonSearchEntry[] | null = null;
export function peopleForSearch(): PersonSearchEntry[] {
  searchEntries ??= [...allPeople().values()].map((p) => ({
    key: p.key,
    name: p.name,
    role: p.roles[0] ?? "",
    href: `/explore/person/${encodeURIComponent(p.key)}`,
    photo: p.photo?.src ?? null,
    count: new Set(p.films.map((f) => f.slug)).size,
  }));
  return searchEntries;
}

/** What someone did on each thing they're credited on, top billing first: "as MJ" for cast with a
 * character, else their roles ("Director"). `billing` is their place in that title's row. */
export function creditsOf(key: string): { slug: string; label: string; billing: number }[] {
  const person = findPerson(key);
  if (!person) return [];
  return [...new Set(person.films.map((f) => f.slug))]
    .flatMap((slug) => {
      const row = allRows().get(slug) ?? [];
      const at = row.findIndex((m) => m.key === person.key);
      if (at < 0) return [];
      const m = row[at];
      const label = m.department === "Cast" && m.role && !/^(cast|actor|actress)$/i.test(m.role) ? `as ${m.role}` : m.roles.map((r) => (r === "Cast" ? "Actor" : r)).join(", ");
      return [{ slug, label, billing: at }];
    })
    .toSorted((a, b) => a.billing - b.billing);
}
