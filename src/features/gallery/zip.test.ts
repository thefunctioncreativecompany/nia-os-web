import { describe, expect, it } from "vitest";

import { zipNames } from "./zip";

describe("zip names", () => {
  it("keeps names unique and safe inside the zip", () => {
    expect(zipNames(["still.jpg", "Still.jpg", "still.jpg", "cut/final.mp4", "notes", "notes", ""])).toEqual([
      "still.jpg",
      "Still (2).jpg",
      "still (3).jpg",
      "cut-final.mp4",
      "notes",
      "notes (2)",
      "file",
    ]);
  });
});
