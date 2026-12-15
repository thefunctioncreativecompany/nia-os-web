import { describe, expect, it } from "vitest";

import { cleanLinks, videoFromUrl } from "./links";

describe("made on nia links", () => {
  it("reads YouTube and Vimeo addresses", () => {
    expect(videoFromUrl("https://youtu.be/dQw4w9WgXcQ?t=3")?.video_id).toBe("dQw4w9WgXcQ");
    expect(videoFromUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")?.video_id).toBe("dQw4w9WgXcQ");
    expect(videoFromUrl("https://youtube.com/shorts/dQw4w9WgXcQ")?.video_id).toBe("dQw4w9WgXcQ");
    expect(videoFromUrl("https://vimeo.com/76979871")).toMatchObject({ provider: "vimeo", video_id: "76979871" });
    expect(videoFromUrl("https://example.com/film.mp4")).toBeNull();
    expect(videoFromUrl("not a link")).toBeNull();
  });

  it("keeps only real web addresses, once each", () => {
    expect(cleanLinks([
      { title: " Vogue ", url: "https://vogue.com/a" },
      { title: "again", url: "https://vogue.com/a" },
      { title: "bad", url: "javascript:alert(1)" },
      { title: "", url: "" },
    ])).toEqual([{ title: "Vogue", url: "https://vogue.com/a" }]);
  });
});
