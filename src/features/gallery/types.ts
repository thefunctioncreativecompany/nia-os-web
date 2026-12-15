// A gallery link's files, shared by the server loader (data.ts) and the page (gallery-view.tsx).
export type GalleryKind = "image" | "document" | "audio" | "video";
export type GalleryFile = {
  id: string; name: string; mime: string; size: number; kind: GalleryKind; url: string; thumbUrl: string | null;
  /** The owner's Final assets folder it sits in (20261216000000_final_asset_folders.sql); null: none. */
  folder: { id: string; name: string; position: number | null } | null;
};
export type Gallery = { title: string; ownerName: string | null; files: GalleryFile[] };
