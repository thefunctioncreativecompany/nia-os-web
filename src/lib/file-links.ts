import "server-only";
import { cacheLife } from "next/cache";

import { createAdminClient } from "@/lib/supabase/admin";

// Links to private project files that stay the same for about 45 minutes, so a browser reuses a
// picture it already has instead of downloading it again on every visit (Ika, 2026-11-14: Supabase's
// free plan, 5 GB of egress a month, was used up; a new link on every page load meant every picture
// was fetched again each time). Each link is signed for an hour and handed out for at most 50
// minutes. The links are kept in Vercel's shared cache (`use cache: remote`), not each server's
// memory: on Vercel every request can land on a fresh server, so the in-memory cache signed a new
// link almost every time (2026-12-14: 1,982 new links and ~320 MB of pictures in one day, the same
// twenty pictures downloaded 25-33 times in an hour). Only pass paths the person may see: read
// them through their own database rules first (or after a share link's or published portfolio's check), because signing passes every rule.

const BUCKET = "project-files";

async function linkFor(path: string): Promise<string | null> {
  "use cache: remote";
  cacheLife({ stale: 45 * 60, revalidate: 45 * 60, expire: 50 * 60 });
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin.storage.from(BUCKET).createSignedUrl(path, 60 * 60);
  return data?.signedUrl ?? null;
}

// 2026-12-15: a project with 150 files asked the shared cache for ~300 links at once and the reads
// timed out (1.5s each, hundreds per page), so the page hung on its placeholders. Now each server
// first reuses the links it already holds, asks the shared cache a few at a time, and once
// FALLBACK_MS has passed signs whatever is left in one request to Supabase.
const memory = new Map<string, { url: string; until: number }>();
const MEMORY_MAX = 5000;
const AT_ONCE = 12;
const FALLBACK_MS = 3000;
// Stop reusing a link this long before it runs out, so a page never shows one that's about to.
const MARGIN_MS = 10 * 60 * 1000;

/** When a signed link stops working, read from its token (0 if it can't be read). */
export function linkExpiry(url: string): number {
  try {
    const token = new URL(url).searchParams.get("token");
    const payload = token?.split(".")[1];
    if (!payload) return 0;
    const exp = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")).exp;
    return typeof exp === "number" ? exp * 1000 : 0;
  } catch {
    return 0;
  }
}

function remember(path: string, url: string) {
  const until = linkExpiry(url) - MARGIN_MS;
  if (until <= Date.now()) return;
  if (memory.size >= MEMORY_MAX) memory.delete(memory.keys().next().value as string);
  memory.set(path, { url, until });
}

/** Path → link for each path (missing ones are left out). */
export async function fileLinks(paths: (string | null | undefined)[]): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  const out = new Map<string, string>();
  const now = Date.now();
  const todo: string[] = [];
  for (const path of unique) {
    const held = memory.get(path);
    if (held && held.until > now) out.set(path, held.url);
    else todo.push(path);
  }
  if (!todo.length) return out;

  // A few at a time from the shared cache, until the time runs out.
  let next = 0;
  let late = false;
  const worker = async () => {
    while (!late && next < todo.length) {
      const path = todo[next++];
      const url = await linkFor(path);
      if (url) {
        out.set(path, url);
        remember(path, url);
      }
    }
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    Promise.all(Array.from({ length: Math.min(AT_ONCE, todo.length) }, worker)),
    new Promise<void>((resolve) => {
      timer = setTimeout(() => {
        late = true;
        resolve();
      }, FALLBACK_MS);
    }),
  ]);
  clearTimeout(timer);

  // Whatever is left: one request to Supabase for all of it.
  const rest = todo.filter((path) => !out.has(path));
  if (rest.length) {
    const admin = createAdminClient();
    const { data } = admin ? await admin.storage.from(BUCKET).createSignedUrls(rest, 60 * 60) : { data: null };
    for (const row of data ?? []) {
      if (row.path && row.signedUrl) {
        out.set(row.path, row.signedUrl);
        remember(row.path, row.signedUrl);
      }
    }
  }
  return out;
}
