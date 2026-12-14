"use server";

import { z } from "zod";

import { getSession } from "@/lib/supabase/session";
import { fileLinks } from "@/lib/file-links";

// Links for private project pictures asked for from the browser (global search) or from shared
// code (Instagram reference covers), through file-links.ts: the same link for a while, so a browser
// reuses a picture it already has instead of downloading it again (Supabase's free plan, 5 GB of
// egress a month; 2026-11-15). Each path is first read as the signed-in person, so the database's
// rules decide what they may see; only then is it signed.

const storagePath = z.string().min(1).max(1000);

/** A link for one project file or its smaller copy, or null when it's gone or not theirs to see. */
export async function projectFileLink(path: unknown): Promise<string | null> {
  const parsed = storagePath.safeParse(path);
  if (!parsed.success) return null;
  const { supabase, user } = await getSession();
  if (!user) return null;
  const visible = (column: "path" | "thumb_path") => supabase.from("project_files").select("id").eq(column, parsed.data).is("deleted_at", null).limit(1);
  const [original, copy] = await Promise.all([visible("path"), visible("thumb_path")]);
  if (!original.data?.length && !copy.data?.length) return null;
  return (await fileLinks([parsed.data])).get(parsed.data) ?? null;
}

/** Links for Instagram reference covers, by path. Ones they can't see are left out. */
export async function referenceCoverLinks(paths: unknown): Promise<Record<string, string>> {
  const parsed = z.array(storagePath).max(200).safeParse(paths);
  if (!parsed.success || parsed.data.length === 0) return {};
  const { supabase, user } = await getSession();
  if (!user) return {};
  const { data } = await supabase.from("project_references").select("cover_path").in("cover_path", parsed.data).is("deleted_at", null);
  const allowed = (data ?? []).map((r) => r.cover_path as string | null);
  return Object.fromEntries(await fileLinks(allowed));
}
