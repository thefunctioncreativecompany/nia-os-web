"use client";

import { useEffect, useState } from "react";

import { createClient } from "@/lib/supabase/client";
import { loadReferences } from "@/features/explore/saves";
import { loadInstagramReferences, referenceHref } from "@/lib/instagram-references";

// The references a project links to (Ika, 2026-11-19: "add the linked references" to Overview):
// Explore titles and pasted Instagram posts, in the team's order as on the References tab, then
// newest first. Explore's list loads only when needed, so Overview stays light. Null until
// loaded: the row waits for them, so they don't push the pictures along after it shows.
// Only Overview shows them, so they load once Overview is open (`wanted`), and Explore's catalogue
// (a large download) only when the project links Explore titles (2026-12-15 performance audit:
// every tab of every project downloaded it).

export type LinkedPicture = { id: string; name: string; url: string | null; note: string | null; /** Its own page: the Explore title, or the Instagram post with its player. */ href: string };

export function useLinkedReferences(projectId: string, wanted = true): LinkedPicture[] | null {
  const [linked, setLinked] = useState<LinkedPicture[] | null>(null);
  const [asked, setAsked] = useState(wanted);
  if (wanted && !asked) setAsked(true);
  useEffect(() => {
    if (!asked) return;
    let live = true;
    const db = createClient();
    void (async () => {
      const [explore, posts, places] = await Promise.all([
        loadReferences(db, projectId),
        loadInstagramReferences(db, projectId).catch(() => []),
        db.from("project_references").select("id, position, note").eq("project_id", projectId).is("deleted_at", null),
      ]);
      const titles = explore.ready ? explore.data : [];
      const exploreItem = titles.length ? (await import("@/features/explore/items")).exploreItem : () => null;
      if (!live) return;
      const arranged = new Map(((places.data ?? []) as { id: string; position: number | null; note: string | null }[]).map((r) => [r.id, r]));
      const place = (id: string) => arranged.get(id)?.position ?? Number.MAX_SAFE_INTEGER;
      const items = [
        ...titles.flatMap((r) => {
          const entry = exploreItem(r.slug);
          return entry ? [{ id: r.id, at: r.createdAt, name: entry.title, url: entry.image ?? null, href: entry.href() }] : [];
        }),
        ...posts.map((p) => ({ id: p.id, at: p.createdAt, name: p.title || p.account || "Instagram post", url: p.coverUrl, href: referenceHref(projectId, p.id) })),
      ].toSorted((a, b) => place(a.id) - place(b.id) || b.at.localeCompare(a.at));
      setLinked(items.map(({ id, name, url, href }) => ({ id, name, url, href, note: arranged.get(id)?.note ?? null })));
    })().catch(() => live && setLinked([]));
    return () => {
      live = false;
    };
  }, [projectId, asked]);
  return linked;
}
