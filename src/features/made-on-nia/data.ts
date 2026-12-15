import "server-only";

import { createClient } from "@/lib/supabase/server";
import { fileLinks } from "@/lib/file-links";
import { shootDatesText } from "@/lib/projects";
import { sentenceCase } from "@/lib/sentence-case";
import { exploreItem } from "@/features/explore/items";
import type { GalleryFile, GalleryKind } from "@/features/gallery/types";
import { cleanLinks } from "./links";
import type { Link, NiaCard, NiaProject, ReviewItem, SubmissionStatus } from "./types";

// Made on Nia, read on the server (20261217000000_made_on_nia.sql). The database decides who sees
// what: approved projects for everyone signed in, waiting ones for Nia staff too. Only after that
// check are the project's files opened, each with a link that lasts an hour.

type Client = Awaited<ReturnType<typeof createClient>>;
type CardRow = { project_id: string; title: string; cover_url: string | null; production_type: string | null; team: string };
type ProjectRow = {
  project_id: string; title: string; description: string | null; cover_url: string | null; production_type: string | null; production_date: string | null;
  duration: string | null; genres: string | null; client: string | null; agency: string | null; shoot_start: string | null; shoot_end: string | null;
  logline: string | null; crew: { name?: string; role?: string }[] | null; team: string; status: SubmissionStatus | null; press: Link[] | null; videos: Link[] | null;
};
type FileRow = { id: string; name: string; path: string; thumb_path: string | null; mime: string; size: number; kind: GalleryKind; tag: "final" | "reference" };
type QueueRow = { project_id: string; title: string; cover_url: string | null; production_type: string | null; team: string; status: SubmissionStatus; submitted_at: string; finals: number };

/** Approved projects, newest first (empty before the migration is run). */
export async function listMadeOnNia(supabase?: Client): Promise<NiaCard[]> {
  const db = supabase ?? (await createClient());
  const { data, error } = await db.rpc("made_on_nia");
  if (error) return [];
  return ((data as CardRow[] | null) ?? []).flatMap((r) => (r.cover_url ? [{ id: r.project_id, title: r.title || "Untitled project", cover: r.cover_url, type: r.production_type, team: r.team }] : []));
}

/** Is the signed-in person Nia staff (reviews Made on Nia)? */
export async function isNiaStaff(supabase?: Client) {
  const db = supabase ?? (await createClient());
  const { data, error } = await db.rpc("is_nia_staff");
  return !error && data === true;
}

/** Staff: projects waiting for review, then the latest decisions. */
export async function reviewQueue(): Promise<ReviewItem[]> {
  const db = await createClient();
  const { data, error } = await db.rpc("explore_review_queue");
  if (error) return [];
  return ((data as QueueRow[] | null) ?? []).map((r) => ({ id: r.project_id, title: r.title || "Untitled project", cover: r.cover_url, type: r.production_type, team: r.team, status: r.status, submittedAt: r.submitted_at, finals: Number(r.finals) }));
}

/** The press and video links in a preview address, or null if it can't be read. */
function readDraft(draft: string): { press: Link[]; videos: Link[] } | null {
  try {
    const value = JSON.parse(Buffer.from(draft, "base64url").toString("utf8"));
    const list = (v: unknown) => (Array.isArray(v) ? v.filter((l): l is Link => typeof l?.title === "string" && typeof l?.url === "string") : []);
    return { press: cleanLinks(list(value?.press)), videos: cleanLinks(list(value?.videos)) };
  } catch {
    return null;
  }
}

/** A Made on Nia page: null when the person may not see it (the database decides: approved for
 * everyone, sent ones for staff, any of their own for the owner, as a preview). `draft`: the
 * owner's unsaved press and video links, shown only to the owner. */
export async function loadMadeOnNia(id: string, draft?: string, first?: number): Promise<NiaProject | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const db = await createClient();
  const [project, files, refs, owner] = await Promise.all([
    db.rpc("made_on_nia_project", { pid: id }).maybeSingle<ProjectRow>(),
    db.rpc("made_on_nia_files", { pid: id }),
    db.rpc("made_on_nia_references", { pid: id }),
    draft ? db.rpc("is_project_owner", { pid: id }) : Promise.resolve({ data: false }),
  ]);
  const links = owner.data === true && draft ? readDraft(draft) : null;
  const p = project.data;
  if (!p) return null;
  const all = (files.data as FileRow[] | null) ?? [];
  const finalRows = all.filter((f) => f.tag === "final");
  const stillRows = all.filter((f) => f.tag === "reference" && f.kind === "image");
  // `first`: the project page shows only the first ones (stills first), so only those get links.
  const firstOf = (list: FileRow[]) => (first === undefined ? list : list.slice(0, first));
  const rows = [
    ...firstOf(finalRows.filter((f) => f.kind === "image")),
    ...firstOf(finalRows.filter((f) => f.kind === "video")),
    ...firstOf(finalRows.filter((f) => f.kind !== "image" && f.kind !== "video")),
    ...firstOf(stillRows),
  ];
  // Checked by the database above: only this project's final assets and reference stills.
  const urls = await fileLinks(rows.flatMap((f) => [f.path, f.thumb_path]));
  const toFile = (f: FileRow): GalleryFile[] => {
    const url = urls.get(f.path);
    return url ? [{ id: f.id, name: f.name, mime: f.mime, size: Number(f.size), kind: f.kind, url, thumbUrl: (f.thumb_path && urls.get(f.thumb_path)) || null, folder: null }] : [];
  };
  const details: [string, string][] = [
    ["Type", p.production_type ? sentenceCase(p.production_type) : ""],
    ["Shoot dates", shootDatesText(p.shoot_start, p.shoot_end)],
    ["Client", p.client ?? ""],
    ["Agency", p.agency ?? ""],
    ["Genres", p.genres ?? ""],
    ["Duration", p.duration ?? ""],
    ["Logline", p.logline ?? ""],
    ["Made by", p.team],
  ].filter((d): d is [string, string] => Boolean(d[1]?.trim()));
  return {
    id: p.project_id,
    title: p.title || "Untitled project",
    description: p.description ?? "",
    cover: p.cover_url,
    team: p.team,
    status: p.status,
    details,
    crew: (p.crew ?? []).flatMap((c) => (c.name?.trim() ? [{ name: c.name.trim(), role: c.role?.trim() ?? "" }] : [])),
    finals: rows.filter((f) => f.tag === "final").flatMap(toFile),
    stills: rows.filter((f) => f.tag === "reference" && f.kind === "image").flatMap(toFile),
    totals: { finals: finalRows.length, stills: stillRows.length },
    references: ((refs.data as string[] | null) ?? []).flatMap((slug) => {
      const item = exploreItem(slug);
      return item ? [item] : [];
    }),
    press: links?.press ?? p.press ?? [],
    videos: links?.videos ?? p.videos ?? [],
  };
}
