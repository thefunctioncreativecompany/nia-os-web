// Credits from TMDB where Wikidata is thin (2026-12-23): pages say where credits come from, TMDB
// adds nobody twice, and brings no photos (pictures of people only with consent).
import { describe, expect, test } from "vitest";
import credits from "./film-credits.json";
import filmPeople from "./film-people.json";
import { creditSources, filmCastAndCrew } from "./film-people";
import { creditNote, creditsFrom } from "@/components/nia/cast-crew-row";

type Row = { id: string; role: string; from?: string };
const CREDITS = credits as Record<string, { people: Row[] }>;
const PEOPLE = filmPeople as Record<string, { name: string; photo?: unknown; tmdb?: number }>;
const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

describe("where credits come from", () => {
  test("the note names each database once, Wikidata first", () => {
    expect(creditsFrom(["wikidata", "tmdb"])).toBe("Credits from Wikidata and TMDB.");
    expect(creditsFrom([])).toBe("");
    expect(creditNote(["tmdb"])).toBe("Credits from TMDB. Photos from Wikimedia Commons, credited on each person’s page.");
    expect(creditNote([])).toBe("Photos from Wikimedia Commons, credited on each person’s page.");
  });
  test("a title Wikidata had no cast for now has TMDB's", () => {
    expect(creditSources("blood-and-water")).toEqual(["tmdb"]);
    expect(filmCastAndCrew("blood-and-water").some((c) => c.name === "Ama Qamata")).toBe(true);
  });
  test("hand-checked credits name no database", () => {
    expect(filmCastAndCrew("how-to-ruin-love").find((c) => c.name === "Sive Mabuya")?.from).toBe("checked");
  });
});

describe("TMDB's people", () => {
  test("bring no photos", () => {
    const onlyTmdb = new Set(Object.values(CREDITS).flatMap((e) => e.people.filter((r) => r.from === "tmdb").map((r) => r.id)));
    const wikidataToo = new Set(Object.values(CREDITS).flatMap((e) => e.people.filter((r) => !r.from).map((r) => r.id)));
    for (const id of onlyTmdb) if (!wikidataToo.has(id)) expect(PEOPLE[id]?.photo, id).toBeUndefined();
  });
  test("are never someone already on the title under another id", () => {
    for (const [slug, e] of Object.entries(CREDITS)) {
      const others = e.people.filter((r) => r.from !== "tmdb").map((r) => plain(PEOPLE[r.id]?.name ?? ""));
      const tmdb = e.people.filter((r) => r.from === "tmdb");
      for (const r of tmdb) expect(others.includes(plain(PEOPLE[r.id].name)), `${slug}: ${PEOPLE[r.id].name}`).toBe(false);
      expect(new Set(tmdb.map((r) => r.id)).size, slug).toBe(tmdb.length);
    }
  });
  test("each have a name", () => {
    for (const e of Object.values(CREDITS)) for (const r of e.people) expect(PEOPLE[r.id]?.name, r.id).toBeTruthy();
  });
});
