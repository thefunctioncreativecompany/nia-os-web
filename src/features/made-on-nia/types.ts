// Made on Nia (Ika, 2026-12-14): projects teams send to Explore, approved by Nia staff
// (20261217000000_made_on_nia.sql). Shared by the server loaders and the pages.
import type { GalleryFile } from "@/features/gallery/types";
import type { ExploreItem } from "@/features/explore/items";
import { sentenceCase } from "@/lib/sentence-case";

export type Link = { title: string; url: string };
export type SubmissionStatus = "waiting" | "approved" | "declined";

/** A project in the Made on Nia row (and View all). */
export type NiaCard = { id: string; title: string; cover: string; type: string | null; team: string };

export type NiaProject = {
  id: string;
  title: string;
  description: string;
  cover: string | null;
  team: string;
  /** null: never sent (the owner's preview). */
  status: SubmissionStatus | null;
  details: [string, string][];
  crew: { name: string; role: string }[];
  finals: GalleryFile[];
  stills: GalleryFile[];
  references: ExploreItem[];
  /** How many final assets and reference pictures there are in all (the page loads only the first ones). */
  totals: { finals: number; stills: number };
  press: Link[];
  videos: Link[];
};

/** Where a project stands with Explore, for the people on it (null: never sent). */
export type Submission = { status: SubmissionStatus; note: string | null; press: Link[]; videos: Link[] } | null;

/** A project waiting for (or recently given) a staff decision. */
export type ReviewItem = { id: string; title: string; cover: string | null; type: string | null; team: string; status: SubmissionStatus; submittedAt: string; finals: number };

export const madeOnNiaHref = (id: string) => `/explore/made-on-nia/${id}`;
/** The owner's preview of the page, with the press and video links typed so far (not yet saved). */
export const madeOnNiaPreviewHref = (id: string, draft: { press: Link[]; videos: Link[] }) => {
  const bytes = new TextEncoder().encode(JSON.stringify(draft));
  const base64 = btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
  return `${madeOnNiaHref(id)}?draft=${base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
};
/** How many final assets and references a Made on Nia page shows before View all (Ika, 2026-12-15). */
export const PREVIEW = 12;
export const MADE_ON_NIA_HREF = "/explore/made-on-nia";
export const MADE_ON_NIA = "Made on Nia";

/** A Made on Nia project as an Explore card: 16:9 at a poster's height, the size a trailer opens
 * to on hover (Ika, 2026-12-15). */
export const niaItem = (c: NiaCard): ExploreItem => ({
  slug: `nia-${c.id}`,
  kind: "nia",
  title: c.title,
  credit: c.team,
  meta: c.type ? sentenceCase(c.type) : "Made on Nia",
  image: c.cover,
  grain: "grain-2",
  aspect: 16 / 9,
  href: () => madeOnNiaHref(c.id),
});

