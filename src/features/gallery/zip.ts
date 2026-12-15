import { Zip, ZipPassThrough } from "fflate";

import type { GalleryFile } from "./types";

// Download all: the gallery's files fetched a few at a time and stored in a zip as they are (pictures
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

/** Reads a response to the end, reporting each piece's size as it arrives. */
async function readAll(res: Response, onBytes: (n: number) => void): Promise<Uint8Array> {
  if (!res.body) {
    const buf = new Uint8Array(await res.arrayBuffer());
    onBytes(buf.byteLength);
    return buf;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    length += value.byteLength;
    onBytes(value.byteLength);
  }
  const out = new Uint8Array(length);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.byteLength;
  }
  return out;
}

/** How many files are fetched at once: faster than one by one, without holding too much at a time. */
const AT_ONCE = 4;

export async function downloadAll(title: string, files: GalleryFile[], onProgress: (share: number) => void) {
  const parts: Uint8Array[] = [];
  let failed: unknown = null;
  const zip = new Zip((err, chunk) => {
    if (err) failed = err;
    else parts.push(chunk);
  });
  // Files in a folder go in a folder of the same name inside the zip.
  const names = zipNames(files.map((f) => f.name)).map((name, i) => {
    const folder = files[i].folder?.name.replace(/[\\/:*?"<>|]+/g, "-").trim();
    return folder ? `${folder}/${name}` : name;
  });
  // Progress by bytes, so the bar moves while a big video comes in.
  const total = Math.max(1, files.reduce((n, f) => n + f.size, 0));
  let received = 0;
  const onBytes = (n: number) => {
    received += n;
    onProgress(Math.min(received / total, 0.99));
  };
  let next = 0;
  const worker = async () => {
    while (next < files.length) {
      const i = next++;
      const res = await fetch(files[i].url);
      if (!res.ok) throw new Error(`Couldn't fetch ${files[i].name}`);
      const data = await readAll(res, onBytes);
      const entry = new ZipPassThrough(names[i]);
      zip.add(entry);
      entry.push(data, true);
    }
  };
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, files.length) }, worker));
  onProgress(1);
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
