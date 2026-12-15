import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";

import {
  PROJECT_COLUMNS,
  toProject,
  type ActivityItem,
  type Project,
  type ProjectRole,
} from "@/lib/projects";
import { getSession } from "@/lib/supabase/session";
import { fileLinks } from "@/lib/file-links";
import { MEETING_LIST_COLUMNS, toMeetingRow, type MeetingRow } from "@/features/meetings/data";

// Loaders for the project screens and Home. They read cookies, so call them inside
// <Suspense>. Row Level Security limits every query to projects the user can access.

const requireUser = cache(async () => {
  const { supabase, user } = await getSession();
  if (!user) redirect("/login");
  return { supabase, user, now: Date.now() };
});

export async function listProjects(query?: string, limit?: number) {
  const { supabase, user, now } = await requireUser();
  let request = supabase
    .from("projects")
    .select(PROJECT_COLUMNS)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false });
  const search = query?.trim();
  if (search) request = request.ilike("title", `%${search.replace(/[%_]/g, "\\$&")}%`);
  if (limit) request = request.limit(limit);
  const { data, error } = await request;
  if (error) throw new Error(`Couldn't load your projects: ${error.message}`);
  // userId lets a page split the person's own projects from ones shared with them.
  return { projects: data.map(toProject), now, userId: user.id };
}

export const getProject = cache(
  async (id: string): Promise<{ project: Project; role: ProjectRole; userId: string; now: number }> => {
    const { supabase, user, now } = await requireUser();
    if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
    // The project and this person's membership at once, so a project shared with them opens
    // after one trip to the database instead of two (2026-11-24 performance audit).
    const [{ data, error }, { data: membership }] = await Promise.all([
      supabase.from("projects").select(PROJECT_COLUMNS).eq("id", id).is("deleted_at", null).maybeSingle(),
      supabase.from("project_members").select("role").eq("project_id", id).eq("user_id", user.id).maybeSingle(),
    ]);
    if (error) throw new Error(`Couldn't load this project: ${error.message}`);
    if (!data) notFound();

    // No membership row means they see it through the workspace, where everyone edits.
    const role: ProjectRole = data.owner_id === user.id ? "owner" : ((membership?.role as ProjectRole | undefined) ?? "editor");
    return { project: toProject(data), role, userId: user.id, now };
  },
);

type ActivityRow = {
  id: number;
  project_id: string;
  actor_id: string | null;
  actor_name: string;
  action: string;
  detail: string;
  created_at: string;
  projects: { title: string } | null;
};

export async function listActivity({ projectId, limit = 5 }: { projectId?: string; limit?: number }) {
  const { supabase, user, now } = await requireUser();
  let request = supabase
    .from("activity")
    .select("id, project_id, actor_id, actor_name, action, detail, created_at, projects(title)")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (projectId) request = request.eq("project_id", projectId);
  const { data, error } = await request.returns<ActivityRow[]>();
  if (error) throw new Error(`Couldn't load recent activity: ${error.message}`);
  const items: ActivityItem[] = data.map((row) => ({
    id: row.id,
    projectId: row.project_id,
    projectTitle: row.projects?.title ?? "",
    actorName: row.actor_name,
    isYou: row.actor_id === user.id,
    action: row.action,
    detail: row.detail,
    createdAt: row.created_at,
  }));
  return { items, now };
}

export async function countProjectPeople(projectId: string) {
  const { supabase } = await requireUser();
  const { data } = await supabase.rpc("project_people", { pid: projectId });
  return (data ?? []).filter((person: { kind: string }) => person.kind !== "invite").length;
}

/** The project tabs' counts that need a lookup: its references (Explore titles and Instagram
 * links; stills are counted from its files) and its comments, removed ones left out. */
export async function countProjectTabExtras(projectId: string) {
  const { supabase } = await requireUser();
  const [refs, comments] = await Promise.all([
    supabase.from("project_references").select("id", { count: "exact", head: true }).eq("project_id", projectId).is("deleted_at", null),
    supabase.rpc("list_comments", { pid: projectId }),
  ]);
  return {
    references: refs.count ?? 0,
    comments: ((comments.data as { removed: boolean }[] | null) ?? []).filter((c) => !c.removed).length,
  };
}

/** Projects this person opened through a view-only link that's still on (audit #11). */
export async function listLinkSharedProjects() {
  const { supabase } = await requireUser();
  const { data } = await supabase.rpc("my_link_shared_projects");
  type Row = { id: string; title: string; description: string; cover_url: string | null; production_type: string | null; stage: string; share_token: string; owner_name: string };
  return ((data ?? []) as Row[]).map((p) => ({
    id: p.id,
    title: p.title,
    description: p.description,
    coverUrl: p.cover_url,
    productionType: p.production_type,
    stage: p.stage,
    token: p.share_token,
    ownerName: p.owner_name,
  }));
}

export type ProjectDocument = { id: string; templateCode: string; title: string; status: string; updatedAt: string; createdBy: string };

/** Documents made from templates and saved to this project (build step 8). */
export async function listProjectDocuments(projectId: string): Promise<ProjectDocument[]> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("documents")
    .select("id, template_code, title, status, updated_at, created_by")
    .eq("project_id", projectId)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false });
  if (error) throw new Error(`Couldn't load this project's documents: ${error.message}`);
  return data.map((d) => ({ id: d.id, templateCode: d.template_code, title: d.title, status: d.status, updatedAt: d.updated_at, createdBy: d.created_by }));
}

/** A project's meetings (newest first; docs/MEETINGS_SPEC.md). Only editors get any (the database
 * rules); none until 20261120000000_meetings.sql is run. */
export async function listProjectMeetings(projectId: string): Promise<MeetingRow[]> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("meetings")
    .select(MEETING_LIST_COLUMNS)
    .eq("project_id", projectId)
    .is("deleted_at", null)
    .order("held_on", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) {
    // Before the migration the table isn't there: no meetings yet.
    if (error.code === "42P01" || error.code === "PGRST205") return [];
    throw new Error(`Couldn't load this project's meetings: ${error.message}`);
  }
  return data.map(toMeetingRow);
}

export type FileKind = "image" | "document" | "audio" | "video";
export type FileTag = "reference" | "raw" | "wip" | "final" | "brief";
export type ProjectFile = {
  id: string; name: string; path: string; mime: string; size: number; kind: FileKind; tag: FileTag | null; createdAt: string; url: string | null; thumbUrl: string | null;
  /** The order the team arranged (final assets, references); null: newest first. */
  position: number | null;
  /** A line about it (a reference's note, 2026-11-15); null until written; undefined before its migration. */
  note?: string | null;
  /** The Final assets folder it sits in (20261216000000_final_asset_folders.sql); undefined before that migration. */
  finalFolderId?: string | null;
  /** The References folder it sits in (20261126000000_reference_folders.sql). */
  folderId?: string | null;
  /** Who uploaded it (shown as "added by" in the gallery). */
  uploadedBy?: string | null;
};

/** Files uploaded to this project, each with a link that works for an hour (the bucket is private). */
export async function listProjectFiles(projectId: string): Promise<ProjectFile[]> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("project_files")
    // Every column, so it reads before a migration adds one (note, 20261118000000).
    .select("*")
    .eq("project_id", projectId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Couldn't load this project's files: ${error.message}`);
  // Read through this person's rules above; links stay the same for a while so pictures are reused.
  const urls = await fileLinks(data.flatMap((f) => [f.path, f.thumb_path]));
  return data.map((f) => ({
    id: f.id,
    name: f.name,
    path: f.path,
    mime: f.mime,
    size: f.size,
    kind: f.kind as FileKind,
    tag: (f.tag as FileTag | null) ?? null,
    createdAt: f.created_at,
    url: urls.get(f.path) ?? null,
    thumbUrl: f.thumb_path ? urls.get(f.thumb_path) ?? null : null,
    position: typeof f.position === "number" ? f.position : null,
    note: "note" in f ? (typeof f.note === "string" ? f.note : null) : undefined,
    finalFolderId: "final_folder_id" in f ? ((f.final_folder_id as string | null) ?? null) : undefined,
    folderId: "folder_id" in f ? ((f.folder_id as string | null) ?? null) : undefined,
    uploadedBy: (f.uploaded_by as string | null) ?? null,
  }));
}
