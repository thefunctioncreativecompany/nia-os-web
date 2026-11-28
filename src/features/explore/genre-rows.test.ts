import { describe, expect, it } from "vitest";

import { genreRows } from "./search-data";

describe("Explore's genre tiles", () => {
  const rows = genreRows(10);

  it("shows the ten genres with the most titles, most first", () => {
    expect(rows).toHaveLength(10);
    for (let i = 1; i < rows.length; i++) expect(rows[i - 1].count).toBeGreaterThanOrEqual(rows[i].count);
  });

  it("gives every tile its own picture", () => {
    expect(new Set(rows.map((r) => r.image)).size).toBe(rows.length);
  });
});

describe("Explore's genres page", () => {
  it("lists every genre on Explore, creator-only ones included", () => {
    const all = genreRows();
    expect(all.length).toBeGreaterThan(10);
    expect(all.map((r) => r.genre)).toEqual(expect.arrayContaining(["Fashion Film", "Branded Content"]));
    expect(all.every((r) => r.image)).toBe(true);
  });
});
