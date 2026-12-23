// People we invite onto Nia are told to search Explore for their own name (2026-12-23: "Sive"
// found nothing). Each must find their profile and their titles, as a new account sees it.
import { beforeAll, describe, expect, test, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { searchDocs } from "./search-data";
import { rankExplore, type SearchDoc } from "./search";
import { findExploreNames, loadExploreCastCrew } from "./search-index";

const INVITED = [{ searches: ["Sive", "Sive Mabuya", "sive mab"], name: "Sive Mabuya", titles: ["how-to-ruin-love", "shaka-ilembe"] }];

let docs: SearchDoc[];
beforeAll(async () => {
  docs = searchDocs({}, await loadExploreCastCrew());
});

describe.each(INVITED)("$name", ({ searches, name, titles }) => {
  test.each(searches)("%s finds their profile and titles", async (q) => {
    const person = (await findExploreNames(q)).find((n) => n.kind === "person" && n.name === name);
    expect(person?.titles.map((t) => t.slug).toSorted()).toEqual(titles.toSorted());
    expect(rankExplore(q, docs).map((h) => h.doc.slug)).toEqual(expect.arrayContaining(titles));
  });
  test.each(titles)("%s lists them in its cast", async (slug) => {
    const doc = docs.find((d) => d.slug === slug);
    expect(doc?.people).toContain(name);
    expect(rankExplore(doc!.title, docs)[0].doc.slug).toBe(slug);
  });
});

test("a nonsense search finds nothing, without errors", async () => {
  expect(await findExploreNames("qzxv blorp")).toEqual([]);
  expect(rankExplore("qzxv blorp", docs)).toEqual([]);
});
