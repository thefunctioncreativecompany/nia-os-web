import { Zip, ZipPassThrough } from "fflate";

import type { GalleryFile } from "./types";

// Download all: the gallery's files fetched one at a time and stored in a zip as they are (pictures
// and video are compressed already, so squeezing them again only costs time). Each file is at
// most 50 MB, so the browser holds the whole collection only briefly.

/** Names made unique inside the zip ("still.jpg", "still (2).jpg"). */
export function zipNames(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((raw) => {
    const name = raw.replace(/[\\/:*?"<>|]+/g, "-").trim() || "file";
    const key = name.toLowerCase();
    const n = (seen.get(key) ?? 0) + 1;
    seen.set(key, n);
    if (n === 1) return name;
    const dot = name.lastIndexOf(".");
    return dot > 0 ? `${name.slice(0, dot)} (${n})${name.slice(dot)}` : `${name} (${n})`;
  });
}

export async function downloadAll(title: string, files: GalleryFile[], onProgress: (done: number) => void) {
  const parts: Uint8Array[] = [];
  let failed: unknown = null;
  const zip = new Zip((err, chunk) => {
    if (err) failed = err;
    else parts.push(chunk);
  });
  const names = zipNames(files.map((f) => f.name));
  for (const [i, file] of files.entries()) {
    const res = await fetch(file.url);
    if (!res.ok) throw new Error(`Couldn't fetch ${file.name}`);
    const entry = new ZipPassThrough(names[i]);
    zip.add(entry);
    entry.push(new Uint8Array(await res.arrayBuffer()), true);
    onProgress(i + 1);
  }
  zip.end();
  if (failed) throw failed;
  const url = URL.createObjectURL(new Blob(parts as BlobPart[], { type: "application/zip" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${zipNames([title])[0]}.zip`;
  a.click();
  // Give the browser a moment to start saving before the file is let go.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
