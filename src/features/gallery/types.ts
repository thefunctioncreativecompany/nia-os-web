// A gallery link's files, shared by the server loader (data.ts) and the page (gallery-view.tsx).
export type GalleryKind = "image" | "document" | "audio" | "video";
export type GalleryFile = { id: string; name: string; mime: string; size: number; kind: GalleryKind; url: string; thumbUrl: string | null };
export type Gallery = { title: string; ownerName: string | null; files: GalleryFile[] };
