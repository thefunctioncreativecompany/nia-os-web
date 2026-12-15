import "server-only";
import { cache } from "react";

import { createClient } from "@/lib/supabase/server";
import { fileLinks } from "@/lib/file-links";
import type { Gallery, GalleryKind } from "./types";

// A project's final assets behind its gallery link (20261215000000_final_assets_gallery.sql).
// The database checks the link and hands over the files tagged Final, nothing else; only then
// does the server open each file with a link that lasts an hour.

type Head = { title: string; cover_url: string | null; production_type: string | null; owner_name: string | null };
type Row = { id: string; name: string; path: string; thumb_path: string | null; mime: string; size: number; kind: GalleryKind; folder_id?: string | null; folder_name?: string | null; folder_position?: number | null };

/** The gallery's title and who shared it, or null when the link is off (one lookup per request). */
export const galleryHead = cache(async (token: string) => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("shared_gallery", { token }).maybeSingle<Head>();
  return data;
});

/** The whole gallery, or null when the link is off. */
export async function loadGallery(token: string): Promise<Gallery | null> {
  const supabase = await createClient();
  const [head, files] = await Promise.all([galleryHead(token), supabase.rpc("shared_gallery_files", { token }).returns<Row>()]);
  if (!head) return null;
  const rows = (files.data ?? []) as Row[];
  // Checked by the link above: only these files are opened.
  const urls = await fileLinks(rows.flatMap((f) => [f.path, f.thumb_path]));
  return {
    title: head.title || "Untitled project",
    ownerName: head.owner_name,
    files: rows.flatMap((f) => {
      const url = urls.get(f.path);
      // Folders come with 20261216000000_final_asset_folders.sql; before it, every file is in none.
      const folder = f.folder_id && f.folder_name ? { id: f.folder_id, name: f.folder_name, position: f.folder_position ?? null } : null;
      return url ? [{ id: f.id, name: f.name, mime: f.mime, size: Number(f.size), kind: f.kind, url, thumbUrl: (f.thumb_path && urls.get(f.thumb_path)) || null, folder }] : [];
    }),
  };
}
