"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Check, ChevronLeft, ChevronRight, Download, FolderPlus, Play, X } from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { currentUser } from "@/lib/supabase/current-user";
import type { FileTag, ProjectFile } from "@/lib/projects-data";
import { timeAgo } from "@/lib/projects";
import { cn } from "@/lib/utils";
import { loadReferences, removeReference } from "@/features/explore/saves";
import { loadInstagramReferences, referenceHref, type InstagramReference } from "@/lib/instagram-references";
import { instagramEmbedFor, type InstagramLink } from "@/lib/instagram";
import { sentenceCase } from "@/lib/sentence-case";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { ChipMenu, ChipRow, FilterChip, chipClass } from "@/components/nia/filter-bar";
import { NotYet } from "@/components/nia/not-yet";
import { CARD_DRAG_TYPE } from "@/components/nia/drag-reorder";
import { ArchiveButton, Dropzone, PageIcon, TAGS, useProjectFiles } from "./project-files";
import { AddInstagramReference } from "./add-instagram-reference";
import { REFERENCES_CHANGED } from "./references-events";
import { GalleryShareButton } from "./gallery-share-button";
import { ZipDownloadButton } from "@/features/gallery/download-button";
import type { GalleryFile } from "@/features/gallery/types";

// A project's references in folders (Ika, 2026-11-24, PR1: "teams sort references into named
// folders instead of one endless gallery; smaller tiles; a full-screen view with next/previous and
// the reference's details"). One gallery for every kind: pictures uploaded as references
// (project_files tagged reference), Explore titles and Instagram posts (project_references).
// Folders (project_reference_folders, 20261126000000_reference_folders.sql) run across the top in
// Marketplace's chip look; each reference sits in one folder or none (Unsorted). Editors make,
// rename, reorder and remove folders, move references by Select + Move to, or by dragging a tile
// onto a folder, and drag tiles to reorder them (the team's order, `position`, as on Overview).
// Opening a tile shows the viewer: the picture, previous and next (buttons and arrow keys), and its
// details (where it's from, folder, note, links). Anything that plays plays there (PR4, 2026-11-25:
// Instagram's player, an Explore title's trailer, uploaded video and sound).
// Selecting works like Finder, File Explorer and Bridge (PR5, Ika 2026-11-25; one click still opens):
// ⌘/Ctrl-click adds one, Shift-click a range, dragging a box across empty space selects what it
// touches (holding ⌘/Ctrl, the box can start on a tile too, for a full grid), the circle on a tile selects it, and once something's selected a click adds to it.
// ⌘/Ctrl+A selects all, Esc clears, arrows move (Shift extends), Space or Enter opens (Space again
// closes, Quick Look), ⌘⇧N / Ctrl+Shift+N makes a folder (with the selection in it), ⌘⌫ / Delete
// removes the selection. Dragging a selection onto a folder moves all of it. Phones keep Select.
// Every reference shows at its own shape (Ika's rule, 2026-11-25: "always display it in the ratio of
// the content itself, and the layout should adapt"): rows of even height that fill the width, each
// tile as wide as its shape needs (like Google Photos; no masonry columns, which leave gaps). The
// upload and link bar stays open for editors; a reference opened from Overview arrives as ?ref=.
// Pictures only in the gallery: a reference's name shows when it's opened (Ika, 2026-11-25).
// One gallery for the tab (Ika, 2026-11-25): the project's other files (raw, work in progress,
// briefs) are here too, behind Explore's dropdown "Type: References ▾" beside the folders; uploads
// take the type in view. A folder's options (rename, move, remove) open on right-click, a long
// press, or the menu key. Dragging to reorder shows a line where the tiles will land.
// The Final assets tab is this same gallery (`mode="final"`, Ika 2026-12-14: "same functionalities
// as references"): only files tagged Final, in their own folders (scope 'final', `final_folder_id`,
// 20261216000000_final_asset_folders.sql), as an even 3:4 grid with thin gaps like Instagram's, with
// the gallery link's share in the heading. No Type menu, Explore titles or Instagram posts there.
// Inside a folder, Add from All brings in files already uploaded (Ika, 2026-12-14).

type Folder = { id: string; name: string; position: number | null };
type Table = "project_files" | "project_references";
type Item = {
  id: string;
  table: Table;
  name: string;
  /** The tile's picture (a smaller copy where there is one) and the viewer's. */
  thumb: string | null;
  picture: string | null;
  at: string;
  /** Where it came from, under its name in the viewer. */
  source: string;
  link?: { href: string; label: string; external?: boolean };
  file?: ProjectFile;
  /** What plays in the viewer, if anything. */
  play?: Playable;
  /** Its shape (width ÷ height) when known before the picture loads. */
  shape?: number;
  /** A label on the tile (an Instagram post's kind of film). */
  label?: string | null;
};
type Playable = { kind: "instagram"; link: InstagramLink; aspect: number; frame: number | null } | { kind: "youtube"; id: string } | { kind: "video" } | { kind: "audio" };
type Placed = { folder: string | null; position: number | null; note: string | null; /** Who added it. */ by?: string | null };
/** What's in view: references (with Explore titles and Instagram posts), one tag of file, or everything. */
type Shown = "reference" | "raw" | "wip" | "brief" | "all";
const TYPES: { value: Shown; label: string }[] = [
  { value: "reference", label: "References" },
  { value: "raw", label: "Raw files" },
  { value: "wip", label: "Work in progress" },
  { value: "brief", label: "Briefs & paperwork" },
  { value: "all", label: "Everything" },
];
/** All, things in no folder, or one folder. */
type View = "all" | "unsorted" | string;

const last = Number.MAX_SAFE_INTEGER;
/** A film poster's shape (Explore's cards). */
const POSTER = 268 / 373;
const GAP = 12;

/** Rows of even height that fill the width, each tile as wide as its shape needs; the last row keeps
 * the usual height rather than stretching. Returns each tile's width and height. */
function justify(shapes: number[], width: number) {
  const target = width >= 1200 ? 220 : width >= 768 ? 180 : 120;
  const out: { w: number; h: number }[] = [];
  let row: number[] = [];
  let sum = 0;
  const close = (h: number) => {
    for (const r of row) out.push({ w: Math.max(40, Math.floor(r * h)), h: Math.round(h) });
    row = [];
    sum = 0;
  };
  for (const r of shapes) {
    row.push(r);
    sum += r;
    const gaps = GAP * (row.length - 1);
    if (sum * target + gaps >= width) close(Math.min(target * 1.6, (width - gaps) / sum));
  }
  if (row.length) close(target);
  return out;
}

export function ProjectReferences({
  projectId,
  files,
  canEdit,
  now,
  mode = "references",
  title = "",
  isOwner = false,
}: {
  projectId: string;
  files: ProjectFile[];
  canEdit: boolean;
  now: number;
  /** References (with the project's other files by Type), or the Final assets tab. */
  mode?: "references" | "final";
  /** The project's name and whether this person owns it: the Final assets heading's gallery share. */
  title?: string;
  isOwner?: boolean;
}) {
  const router = useRouter();
  const final = mode === "final";
  const { live: allFiles, remove: archive, retag, retagMany, refresh, restored } = useProjectFiles(files);
  const [kind, setKind] = useState<Shown>("reference");
  const live = allFiles.filter((f) => (final ? f.tag === "final" : f.tag !== "final" && (kind === "all" || f.tag === kind)));
  const withLinks = !final && (kind === "reference" || kind === "all");
  // Explore's catalogue (a large download) turns a saved title back into a card; it loads only
  // when Explore titles are in view, never for Final assets (2026-12-15 performance audit).
  const [catalogue, setCatalogue] = useState<typeof import("@/features/explore/items") | null>(null);
  useEffect(() => {
    if (!withLinks || catalogue) return;
    let live = true;
    void import("@/features/explore/items").then((m) => live && setCatalogue(m));
    return () => {
      live = false;
    };
  }, [withLinks, catalogue]);
  // Where a file's folder is kept, and what the things in view are called.
  const folderColumn = final ? "final_folder_id" : "folder_id";
  const noun = (n: number) => (final ? (n === 1 ? "final asset" : "final assets") : n === 1 ? "reference" : "references");
  const [folders, setFolders] = useState<Folder[] | null>(null);
  // Folders need their migration; until it's run the gallery shows without them.
  const [foldersOn, setFoldersOn] = useState(true);
  // Final assets have no Explore titles, so they show without waiting (null: still loading).
  const [explore, setExplore] = useState<{ id: string; slug: string; at: string }[] | null>(final ? [] : null);
  const [posts, setPosts] = useState<InstagramReference[] | null>(null);
  const [postsOff, setPostsOff] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // Each reference's folder, place and note, from both tables.
  const [placed, setPlaced] = useState<Map<string, Placed>>(new Map());
  const [chosen, setView] = useState<View>("all");
  // Names of the people on the project, for "added by".
  const [names, setNames] = useState<Map<string, string>>(new Map());

  // A file's folder, place and note come with the page's files, so the gallery shows at once
  // (2026-12-15: it used to ask the database again each time the tab opened). When the page's
  // files change (an upload, a refresh), their places are read from them again.
  const fileIds = files.map((f) => f.id).join(",");
  const [placedFrom, setPlacedFrom] = useState<string | null>(null);
  if (placedFrom !== fileIds) {
    setPlacedFrom(fileIds);
    setPlaced((was) => {
      const next = new Map(was);
      for (const f of files) next.set(f.id, { folder: (final ? f.finalFolderId : f.folderId) ?? null, position: f.position, note: f.note ?? null, by: f.uploadedBy ?? null });
      return next;
    });
  }

  /** Loads the linked references and folders; returns the Instagram posts as loaded. */
  const loadLinked = useCallback(async () => {
    const db = createClient();
    const [ex, ig, places, fl, people, me] = await Promise.all([
      // Final assets are files only: no Explore titles or Instagram posts to load.
      final ? Promise.resolve({ ready: true as const, data: [] }) : loadReferences(db, projectId),
      final ? Promise.resolve([]) : loadInstagramReferences(db, projectId).catch(() => null),
      final ? Promise.resolve({ data: [], error: null }) : db.from("project_references").select("id, folder_id, position, note, added_by").eq("project_id", projectId).is("deleted_at", null),
      // Every column, so it reads before 20261216000000_final_asset_folders.sql adds `scope`; Final
      // assets' folders are left out below.
      db.from("project_reference_folders").select("*").eq("project_id", projectId).is("deleted_at", null),
      db.rpc("project_people", { pid: projectId }),
      currentUser(db),
    ]);
    setNames(new Map(((people.data ?? []) as { user_id: string | null; name: string | null }[]).flatMap((p) => (p.user_id && p.name ? [[p.user_id, p.user_id === me?.id ? "you" : p.name] as const] : []))));
    if (ex.ready) setExplore(ex.data.map((r) => ({ id: r.id, slug: r.slug, at: r.createdAt })));
    else setProblem(ex.error);
    if (ig) setPosts(ig as InstagramReference[]);
    else {
      setPosts([]);
      setPostsOff(true);
    }
    if (!places.error) {
      setPlaced((was) => {
        const next = new Map(was);
        for (const r of places.data as { id: string; folder_id: string | null; position: number | null; note: string | null; added_by: string | null }[]) next.set(r.id, { folder: r.folder_id, position: r.position, note: r.note, by: r.added_by });
        return next;
      });
    }
    if (fl.error) {
      setFoldersOn(false);
      setFolders([]);
    } else
      setFolders(
        (fl.data as (Folder & { scope?: string })[])
          .filter((f) => (f.scope ?? "references") === (final ? "final" : "references"))
          .map(({ id, name, position }) => ({ id, name, position }))
          .toSorted((a, b) => (a.position ?? last) - (b.position ?? last) || a.name.localeCompare(b.name)),
      );
    return (ig ?? []) as InstagramReference[];
  }, [projectId, final]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the database answers
    void loadLinked();
    const again = () => void loadLinked();
    window.addEventListener(REFERENCES_CHANGED, again);
    return () => window.removeEventListener(REFERENCES_CHANGED, again);
  }, [loadLinked]);

  // ---- The gallery ----
  const items: Item[] = [
    ...live.map((f): Item => ({
      id: f.id,
      table: "project_files",
      name: f.name,
      thumb: f.kind === "image" ? (f.thumbUrl ?? f.url) : f.thumbUrl,
      picture: f.kind === "image" ? f.url : f.thumbUrl,
      at: f.createdAt,
      source: `Uploaded ${timeAgo(f.createdAt, now)}`,
      link: f.url ? { href: `${f.url}&download=${encodeURIComponent(f.name)}`, label: "Download" } : undefined,
      file: f,
      play: f.kind === "video" ? { kind: "video" } : f.kind === "audio" ? { kind: "audio" } : undefined,
    })),
    ...(withLinks && catalogue ? (explore ?? []) : []).flatMap((r): Item[] => {
      const entry = catalogue!.exploreItem(r.slug);
      const trailer = catalogue!.hoverVideoId(r.slug);
      return entry
        ? [{ id: r.id, table: "project_references", name: entry.title, thumb: entry.image, picture: entry.image, at: r.at, source: "From Explore", link: { href: entry.href(), label: "Open in Explore" }, play: trailer ? { kind: "youtube", id: trailer } : undefined, shape: entry.aspect ?? POSTER }]
        : [];
    }),
    ...(withLinks ? (posts ?? []) : []).map((p): Item => ({
      id: p.id,
      table: "project_references",
      name: p.title || p.account || "Instagram post",
      thumb: p.coverUrl,
      picture: p.coverUrl,
      at: p.createdAt,
      source: p.account ? `Instagram · @${p.account}` : "Instagram",
      link: { href: referenceHref(projectId, p.id), label: "Open the post" },
      play: { kind: "instagram", link: p.link, aspect: p.aspect ?? 4 / 5, frame: p.frame },
      shape: p.aspect ?? undefined,
      label: p.productionType ? sentenceCase(p.productionType) : null,
    })),
  ];
  const place = (id: string) => placed.get(id) ?? { folder: null, position: null, note: null };
  const ordered = items.toSorted((a, b) => (place(a.id).position ?? last) - (place(b.id).position ?? last) || b.at.localeCompare(a.at));
  const known = new Set((folders ?? []).map((f) => f.id));
  // A folder removed elsewhere shows All.
  const view: View = chosen !== "all" && chosen !== "unsorted" && folders && !known.has(chosen) ? "all" : chosen;
  const folderOf = (id: string) => {
    const f = place(id).folder;
    return f && known.has(f) ? f : null;
  };
  const inView = (v: View) => (v === "all" ? ordered : v === "unsorted" ? ordered.filter((i) => !folderOf(i.id)) : ordered.filter((i) => folderOf(i.id) === v));
  const shown = inView(view);
  const loading = (explore === null || (withLinks && !!explore.length && !catalogue)) && !problem;
  const currentFolder = folders?.find((f) => f.id === view) ?? null;

  // ---- Changes ----
  const db = () => createClient();
  const update = async (item: Pick<Item, "id" | "table">, patch: Record<string, unknown>) => (await db().from(item.table).update(patch).eq("id", item.id)).error;

  const moveTo = async (list: Item[], folder: string | null) => {
    if (!list.length) return;
    const before = new Map(placed);
    setPlaced((was) => {
      const next = new Map(was);
      for (const i of list) next.set(i.id, { ...place(i.id), folder });
      return next;
    });
    const byTable = (t: Table) => list.filter((i) => i.table === t).map((i) => i.id);
    const results = await Promise.all((["project_files", "project_references"] as const).filter((t) => byTable(t).length).map((t) => db().from(t).update({ [t === "project_files" ? folderColumn : "folder_id"]: folder }).in("id", byTable(t))));
    const failed = results.find((r) => r.error);
    if (failed) {
      setPlaced(before);
      return void toast.error(`Couldn't move ${list.length === 1 ? list[0].name : `those ${noun(2)}`}. Try again.`);
    }
    const where = folder ? (folders?.find((f) => f.id === folder)?.name ?? "the folder") : "Unsorted";
    toast.success(`${list.length === 1 ? list[0].name : `${list.length} ${noun(2)}`} moved to ${where}`, {
      action: { label: "Undo", onClick: () => void Promise.all(list.map((i) => update(i, { [i.table === "project_files" ? folderColumn : "folder_id"]: before.get(i.id)?.folder ?? null }))).then(() => setPlaced(before)) },
    });
  };

  // Reordering within what's shown saves each shown reference's place (0, 1, 2…).
  const reorder = async (moved: string[], toId: string, after = false) => {
    if (moved.includes(toId)) return;
    const ids = shown.map((i) => i.id).filter((id) => !moved.includes(id));
    const at = ids.indexOf(toId);
    if (at < 0) return;
    ids.splice(after ? at + 1 : at, 0, ...moved.filter((id) => shown.some((i) => i.id === id)));
    const before = new Map(placed);
    setPlaced((was) => {
      const next = new Map(was);
      ids.forEach((id, position) => next.set(id, { ...place(id), position }));
      return next;
    });
    const results = await Promise.all(ids.map((id, position) => update(shown.find((i) => i.id === id)!, { position })));
    if (results.some(Boolean)) {
      setPlaced(before);
      toast.error("Couldn't save the order. Try again.");
    }
  };

  const saveNote = async (item: Item, text: string) => {
    const note = text.trim().slice(0, 1000) || null;
    if (place(item.id).note === note) return;
    if (await update(item, { note })) return void toast.error("Couldn't save the note. Try again.");
    setPlaced((was) => new Map(was).set(item.id, { ...place(item.id), note }));
  };

  const removeItem = async (item: Item) => {
    if (item.file) return void archive(item.file);
    const result = await removeReference(db(), item.id);
    if (!result.ready) return void toast.error(result.error);
    toast.success(`Removed ${item.name} from references.`);
    await loadLinked();
    window.dispatchEvent(new Event(REFERENCES_CHANGED));
  };

  // ---- Folders ----
  // `withSelection`: a new folder that takes what's selected (Finder's New Folder with Selection).
  const [naming, setNaming] = useState<{ folder: Folder | null; withSelection?: boolean } | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<Folder | null>(null);
  // Add from All: picking files already uploaded to go into the folder in view.
  const [adding, setAdding] = useState(false);
  const saveFolder = async (name: string) => {
    const clean = name.trim().slice(0, 60);
    if (!clean || !folders) return false;
    const clash = folders.find((f) => f.name.toLowerCase() === clean.toLowerCase() && f.id !== naming?.folder?.id);
    if (clash) {
      toast.error(`There's already a folder called ${clash.name}.`);
      return false;
    }
    if (naming?.folder) {
      const { error } = await db().from("project_reference_folders").update({ name: clean, updated_at: new Date().toISOString() }).eq("id", naming.folder.id);
      if (error) {
        toast.error("Couldn't rename the folder. Try again.");
        return false;
      }
      const id = naming.folder.id;
      setFolders((was) => was?.map((f) => (f.id === id ? { ...f, name: clean } : f)) ?? was);
      return true;
    }
    const { data, error } = await db().from("project_reference_folders").insert({ project_id: projectId, name: clean, position: folders.length, ...(final ? { scope: "final" } : {}) }).select("id, name, position").single();
    if (error) {
      toast.error(error.code === "23505" ? `There's already a folder called ${clean}.` : "Couldn't make the folder. Try again.");
      return false;
    }
    setFolders((was) => [...(was ?? []), data as Folder]);
    if (naming?.withSelection && pickedItems.length) {
      await moveTo(pickedItems, (data as Folder).id);
      clearPicked();
    }
    setView((data as Folder).id);
    return true;
  };
  const moveFolder = async (folder: Folder, by: -1 | 1) => {
    if (!folders) return;
    const list = [...folders];
    const from = list.findIndex((f) => f.id === folder.id);
    const to = from + by;
    if (to < 0 || to >= list.length) return;
    list.splice(to, 0, list.splice(from, 1)[0]);
    const before = folders;
    setFolders(list.map((f, position) => ({ ...f, position })));
    const results = await Promise.all(list.map((f, position) => db().from("project_reference_folders").update({ position }).eq("id", f.id)));
    if (results.some((r) => r.error)) {
      setFolders(before);
      toast.error("Couldn't save the folder order. Try again.");
    }
  };
  const removeFolder = async (folder: Folder) => {
    const { error } = await db().rpc("remove_reference_folder", { folder_id: folder.id });
    if (error) return void toast.error("Couldn't remove the folder. Try again.");
    setPlaced((was) => new Map([...was].map(([id, p]) => [id, p.folder === folder.id ? { ...p, folder: null } : p])));
    setFolders((was) => was?.filter((f) => f.id !== folder.id) ?? was);
    setView("all");
    toast.success(`Removed ${folder.name}. Its ${noun(2)} are in Unsorted.`);
  };

  // ---- Selecting (Finder, File Explorer, Bridge) ----
  // Touch screens turn on selecting with the Select button; pointers select straight away.
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const anchor = useRef<number | null>(null);
  const pickedItems = shown.filter((i) => picked.has(i.id));
  const choosing = selecting || picked.size > 0;
  const clearPicked = () => {
    setSelecting(false);
    setPicked(new Set());
    anchor.current = null;
  };
  const toggle = (id: string) =>
    setPicked((was) => {
      const next = new Set(was);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const pickRange = (to: number, keep: boolean) => {
    const from = anchor.current ?? to;
    const ids = shown.slice(Math.min(from, to), Math.max(from, to) + 1).map((i) => i.id);
    setPicked((was) => new Set([...(keep ? was : []), ...ids]));
  };
  const onTile = (e: React.MouseEvent, item: Item, i: number) => {
    if (canEdit && (e.metaKey || e.ctrlKey)) {
      toggle(item.id);
      anchor.current = i;
    } else if (canEdit && e.shiftKey) pickRange(i, e.metaKey || e.ctrlKey);
    else if (choosing) {
      toggle(item.id);
      anchor.current = i;
    } else if (!item.file && item.link) router.push(item.link.href);
    // An Explore title opens its page and an Instagram post its own (with Instagram's player), as
    // before PR1 (Ika, 2026-11-25); uploads open the viewer.
    else setViewing(i);
  };

  // Dragging a box across empty space selects what it touches (Shift or ⌘/Ctrl adds to the selection).
  // Holding ⌘/Ctrl it can start on a tile, since a full grid has little empty space (Ika, 2026-12-15);
  // a ⌘/Ctrl-click that doesn't move still adds that one tile.
  const grid = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const boxStart = useRef<{ x: number; y: number; base: Set<string>; onTile: boolean } | null>(null);
  const onGridPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canEdit || e.button !== 0 || e.pointerType !== "mouse") return;
    const mod = e.metaKey || e.ctrlKey;
    const onTile = !!(e.target as HTMLElement).closest("[data-tile]");
    if (onTile && !mod) return;
    const r = grid.current!.getBoundingClientRect();
    boxStart.current = { x: e.clientX - r.left, y: e.clientY - r.top, base: e.shiftKey || mod ? new Set(picked) : new Set(), onTile };
    if (!e.shiftKey && !mod) setPicked(new Set());
    // On a tile the pointer is held only once the box starts, so a plain ⌘-click still reaches the tile.
    if (!onTile) e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onGridPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = boxStart.current;
    if (!start || !grid.current) return;
    const r = grid.current.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const rect = { x: Math.min(start.x, x), y: Math.min(start.y, y), w: Math.abs(x - start.x), h: Math.abs(y - start.y) };
    if (rect.w < 4 && rect.h < 4) return;
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId);
    setBox(rect);
    const hit = new Set(start.base);
    grid.current.querySelectorAll<HTMLElement>("[data-tile]").forEach((el) => {
      const t = el.getBoundingClientRect();
      const tx = t.left - r.left;
      const ty = t.top - r.top;
      if (tx < rect.x + rect.w && tx + t.width > rect.x && ty < rect.y + rect.h && ty + t.height > rect.y) hit.add(el.dataset.tile!);
    });
    setPicked(hit);
  };
  const onGridPointerUp = () => {
    boxStart.current = null;
    setBox(null);
  };

  // Keys in the grid.
  const tileButtons = () => [...(grid.current?.querySelectorAll<HTMLButtonElement>("[data-tile] > button[data-open]") ?? [])];
  const onGridKey = (e: React.KeyboardEvent) => {
    const mod = e.metaKey || e.ctrlKey;
    const buttons = tileButtons();
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (canEdit && mod && e.key.toLowerCase() === "a") {
      e.preventDefault();
      setPicked(new Set(shown.map((i) => i.id)));
    } else if (e.key === "Escape" && picked.size) {
      e.preventDefault();
      clearPicked();
    } else if (e.key === " " && at >= 0) {
      e.preventDefault();
      setViewing(at);
    } else if (canEdit && picked.size && ((e.key === "Backspace" && mod) || e.key === "Delete")) {
      e.preventDefault();
      setConfirmBulk(true);
    } else if (at >= 0 && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      let to = at + (e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0);
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        // The nearest tile in the row above or below.
        const here = buttons[at].getBoundingClientRect();
        const mid = here.left + here.width / 2;
        const rows = buttons.map((b, n) => ({ n, r: b.getBoundingClientRect() })).filter(({ r }) => (e.key === "ArrowDown" ? r.top > here.top + 2 : r.top < here.top - 2));
        const nextTop = e.key === "ArrowDown" ? Math.min(...rows.map(({ r }) => r.top)) : Math.max(...rows.map(({ r }) => r.top));
        const row = rows.filter(({ r }) => Math.abs(r.top - nextTop) < 2);
        if (row.length) to = row.reduce((best, x) => (Math.abs(x.r.left + x.r.width / 2 - mid) < Math.abs(best.r.left + best.r.width / 2 - mid) ? x : best)).n;
      }
      to = Math.min(buttons.length - 1, Math.max(0, to));
      buttons[to].focus();
      if (canEdit && e.shiftKey) {
        if (anchor.current === null) anchor.current = at;
        pickRange(to, false);
      }
    }
  };
  // ⌘⇧N / Ctrl+Shift+N: a new folder, taking the selection when there is one.
  useEffect(() => {
    if (!canEdit || !foldersOn) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || !e.shiftKey || e.key.toLowerCase() !== "n") return;
      if ((e.target as HTMLElement).closest("input, textarea, [contenteditable], [role=dialog]")) return;
      e.preventDefault();
      setNaming({ folder: null, withSelection: picked.size > 0 });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canEdit, foldersOn, picked]);

  // Removing what's selected: pictures go to the archive, linked titles and posts come off.
  const [confirmBulk, setConfirmBulk] = useState(false);
  const removePicked = async () => {
    const list = pickedItems;
    const filesOut = list.filter((i) => i.file);
    const linksOut = list.filter((i) => !i.file);
    const results = await Promise.all([...filesOut.map((i) => db().rpc("remove_project_file", { file_id: i.id })), ...linksOut.map((i) => removeReference(db(), i.id))]);
    const failed = results.filter((r) => ("error" in r && r.error) || ("ready" in r && !r.ready)).length;
    clearPicked();
    if (failed) toast.error(`Couldn't remove ${failed} of them. Try again.`);
    else toast.success(`Removed ${list.length} ${noun(list.length)}${filesOut.length ? "; files are in the archive" : ""}.`);
    if (filesOut.length) refresh();
    if (linksOut.length) {
      await loadLinked();
      window.dispatchEvent(new Event(REFERENCES_CHANGED));
    }
  };

  // ---- Dragging (onto a folder to move what's dragged there, onto a tile to reorder one) ----
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  // Where dragged tiles will land: before or after this tile (a line between them).
  const [slot, setSlot] = useState<{ id: string; after: boolean } | null>(null);
  // A folder's menu: right-click, a long press, or the menu key.
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const press = useRef<number | null>(null);
  const carries = (e: React.DragEvent) => [...e.dataTransfer.types].includes(CARD_DRAG_TYPE);
  const dropOnFolder = (folder: string | null) =>
    canEdit && foldersOn
      ? {
          onDragOver: (e: React.DragEvent) => {
            if (!carries(e)) return;
            e.preventDefault();
            setOver(`folder:${folder ?? "unsorted"}`);
          },
          onDragLeave: () => setOver(null),
          onDrop: (e: React.DragEvent) => {
            const ids = e.dataTransfer.getData(CARD_DRAG_TYPE).split(",");
            setOver(null);
            const list = items.filter((i) => ids.includes(i.id) && folderOf(i.id) !== folder);
            if (list.length) void moveTo(list, folder).then(() => ids.length > 1 && setPicked(new Set()));
          },
        }
      : {};

  // ---- Adding ----
  const inFolder = currentFolder?.id ?? null;
  const postAdded = async () => {
    const had = new Set((posts ?? []).map((p) => p.id));
    const latest = await loadLinked();
    // Added inside a folder: the new post goes into it.
    const fresh = latest.filter((p) => !had.has(p.id));
    if (inFolder && fresh.length) {
      const ids = fresh.map((p) => p.id);
      const { error } = await db().from("project_references").update({ folder_id: inFolder }).in("id", ids);
      if (!error) setPlaced((was) => new Map([...was, ...ids.map((id) => [id, { ...place(id), folder: inFolder }] as const)]));
    }
  };

  // ---- Shapes and the grid's width ----
  const [shapes, setShapes] = useState<Record<string, number>>({});
  const measured = (id: string, img: HTMLImageElement) => {
    if (!img.naturalWidth || !img.naturalHeight) return;
    const r = img.naturalWidth / img.naturalHeight;
    setShapes((was) => (Math.abs((was[id] ?? 0) - r) < 0.01 ? was : { ...was, [id]: r }));
  };
  const shapeOf = (item: Item) => shapes[item.id] ?? item.shape ?? (item.file?.kind === "video" ? 16 / 9 : item.file?.kind === "document" ? 3 / 4 : item.file ? 1 : POSTER);
  const [gridWidth, setGridWidth] = useState(0);
  const gridRef = grid;
  useLayoutEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setGridWidth(Math.floor(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
    // The grid appears once there are references to show.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, shown.length > 0]);
  const sizes = gridWidth ? justify(shown.map(shapeOf), gridWidth) : [];

  // ---- Viewer ----
  const [viewing, setViewing] = useState<number | null>(null);
  const open = shown[viewing ?? -1] ?? null;
  const step = (by: number) => setViewing((v) => (v === null || shown.length === 0 ? v : (v + by + shown.length) % shown.length));

  // A reference opened from Overview's row arrives as ?ref=<id>: open it, once.
  const asked = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (asked.current === undefined) asked.current = new URLSearchParams(window.location.search).get("ref");
    const id = asked.current;
    if (!id || loading) return;
    const at = shown.findIndex((i) => i.id === id);
    asked.current = null;
    const url = new URL(window.location.href);
    url.searchParams.delete("ref");
    window.history.replaceState(window.history.state, "", url);
    if (at >= 0) setViewing(at);
  }, [loading, shown]);

  // Final assets' Download: what's picked, or everything in view, as the gallery link's zip takes them
  // (in folders, as on the link).
  const zipFiles = (list: Item[]): GalleryFile[] =>
    list.flatMap((i) => {
      const f = i.file;
      if (!f?.url) return [];
      const folder = folders?.find((d) => d.id === folderOf(i.id)) ?? null;
      return [{ id: f.id, name: f.name, mime: f.mime, size: f.size, kind: f.kind, url: f.url, thumbUrl: f.thumbUrl, folder }];
    });

  const count = (v: View) => inView(v).length;
  const unsorted = count("unsorted");
  const hasFolders = foldersOn && (folders?.length ?? 0) > 0;

  return (
    <section id={final ? "final-assets" : "references"} aria-labelledby="project-references" className="flex scroll-mt-24 flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="project-references" className="text-subtitle font-semibold text-foreground">
          {final ? "Final assets" : <>References {items.length > 0 && <span className="text-micro font-normal text-muted-foreground">{items.length}</span>}</>}
        </h2>
        {(canEdit || final) && (
          <div className="flex items-center gap-2">
            {canEdit && currentFolder && (
              <Button variant="ghost" size="compact" onClick={() => setAdding(true)}>
                Add from All
              </Button>
            )}
            {canEdit && shown.length > 1 && (
              // Touch screens: pointers select by clicking (see above).
              <Button variant="ghost" size="compact" className="pointer-fine:hidden" onClick={() => (choosing ? clearPicked() : setSelecting(true))}>
                {choosing ? "Done" : "Select"}
              </Button>
            )}
            {final && shown.length > 0 && <ZipDownloadButton variant="secondary" size="compact" title={currentFolder ? `${title} - ${currentFolder.name}` : title} files={zipFiles(picked.size ? pickedItems : shown)} selected={picked.size} onDone={clearPicked} />}
            {/* One share for the lot: the gallery link (owners only). */}
            {final && isOwner && <GalleryShareButton projectId={projectId} title={title} />}
          </div>
        )}
      </div>

      <ChipRow aria-label="Folders and type">
        <FilterChip on={view === "all"} count={inView("all").length} onClick={() => setView("all")}>
          All
        </FilterChip>
        {foldersOn &&
          (folders ?? []).map((f) => (
            <DropdownMenu key={f.id} open={menuFor === f.id} onOpenChange={(o) => setMenuFor(o ? f.id : null)}>
              <DropdownMenuTrigger asChild>
                <FilterChip
                  on={view === f.id}
                  count={count(f.id)}
                  aria-haspopup={canEdit ? "menu" : undefined}
                  // A click picks the folder; its menu opens on right-click (below), not here.
                  onPointerDown={(e) => {
                    e.preventDefault();
                    if (canEdit && e.pointerType === "touch") press.current = window.setTimeout(() => setMenuFor(f.id), 500);
                  }}
                  onPointerUp={() => press.current && window.clearTimeout(press.current)}
                  onPointerLeave={() => press.current && window.clearTimeout(press.current)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
                      e.preventDefault();
                      setView(f.id);
                    }
                  }}
                  onClick={() => setView(f.id)}
                  onContextMenu={(e) => {
                    if (!canEdit) return;
                    e.preventDefault();
                    setMenuFor(f.id);
                  }}
                  {...dropOnFolder(f.id)}
                  className={cn(over === `folder:${f.id}` && "border-nia-blue bg-nia-blue/10")}
                >
                  {f.name}
                </FilterChip>
              </DropdownMenuTrigger>
              {canEdit && (
                <DropdownMenuContent align="start">
                  <DropdownMenuItem onSelect={() => setNaming({ folder: f })}>Rename</DropdownMenuItem>
                  <DropdownMenuItem disabled={folders?.[0]?.id === f.id} onSelect={() => void moveFolder(f, -1)}>
                    Move earlier
                  </DropdownMenuItem>
                  <DropdownMenuItem disabled={folders?.at(-1)?.id === f.id} onSelect={() => void moveFolder(f, 1)}>
                    Move later
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => setConfirmRemove(f)}>
                    Remove folder
                  </DropdownMenuItem>
                </DropdownMenuContent>
              )}
            </DropdownMenu>
          ))}
        {hasFolders && unsorted > 0 && (
          <FilterChip on={view === "unsorted"} count={unsorted} onClick={() => setView("unsorted")} {...dropOnFolder(null)} className={cn(over === "folder:unsorted" && "border-nia-blue bg-nia-blue/10")}>
            Unsorted
          </FilterChip>
        )}
        {canEdit && foldersOn && (
          <button type="button" onClick={() => setNaming({ folder: null })} className={cn(chipClass(false), "border-dashed text-muted-foreground")}>
            <FolderPlus aria-hidden className="size-4" /> New folder
          </button>
        )}
        {!final && <ChipMenu label="Type:" value={kind} defaultValue="reference" onChange={setKind} options={TYPES} />}
      </ChipRow>

      {canEdit && (
        <div className="flex flex-col gap-3 rounded-2xl border border-border p-4">
          <Dropzone projectId={projectId} tag={final ? "final" : kind === "all" ? "auto" : kind} folderId={inFolder} onUploaded={refresh} hint={currentFolder ? `${final ? "Files" : "Pictures"} go into ${currentFolder.name}` : undefined} />
          {final ? null : postsOff ? <NotYet>Adding Instagram links isn&rsquo;t switched on yet.</NotYet> : <AddInstagramReference projectId={projectId} held={new Set((posts ?? []).map((p) => p.link.code))} onAdded={() => void postAdded()} />}
        </div>
      )}

      {problem && <NotYet>{problem} Titles added from Explore will show here.</NotYet>}

      {loading ? (
        <ul aria-hidden className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-8">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="flex flex-col gap-1.5">
              <Skeleton className="aspect-[4/5] w-full rounded-lg" />
              <Skeleton className="h-3 w-3/4" />
            </li>
          ))}
        </ul>
      ) : shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {items.length === 0 && final ? (canEdit ? "No final assets yet. Upload them above, or tag files as Final." : "No final assets yet.") : items.length === 0 ? (kind !== "reference" ? `No ${TYPES.find((t) => t.value === kind)!.label.toLowerCase()} yet.` : canEdit ? "No references yet. Add pictures or Instagram links, or titles from Inspiration below." : "No references yet.") : currentFolder ? `Nothing in ${currentFolder.name} yet.` : "Nothing here."}
        </p>
      ) : (
        <div
          ref={grid}
          className="relative -m-2 p-2 select-none"
          onPointerDown={onGridPointerDown}
          onPointerMove={onGridPointerMove}
          onPointerUp={onGridPointerUp}
          onPointerCancel={onGridPointerUp}
          onKeyDown={onGridKey}
        >
          {/* References at their own shape; final assets as an even 3:4 grid with thin gaps (Ika, 2026-12-14). */}
          <ul aria-label={final ? "Final assets" : "References"} className={final ? "grid grid-cols-2 gap-1 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6" : "flex flex-wrap items-start gap-3"}>
            {shown.map((item, i) => {
              const on = picked.has(item.id);
              const size = sizes[i] ?? { w: 160, h: 180 };
              return (
                <li
                  style={final ? undefined : { width: size.w }}
                  key={item.id}
                  data-tile={item.id}
                  className={cn("group relative flex shrink-0 flex-col gap-1.5", final ? "rounded-sm" : "rounded-lg", dragging && (dragging === item.id || (picked.has(dragging) && on)) && "opacity-40")}
                  draggable={canEdit && !selecting}
                  onDragStart={(e) => {
                    // ⌘/Ctrl held on a tile draws a box instead of dragging.
                    if (boxStart.current) {
                      e.preventDefault();
                      return;
                    }
                    // A selected tile carries the whole selection.
                    const ids = on && picked.size > 1 ? pickedItems.map((x) => x.id) : [item.id];
                    e.dataTransfer.setData(CARD_DRAG_TYPE, ids.join(","));
                    e.dataTransfer.effectAllowed = "move";
                    setDragging(item.id);
                  }}
                  onDragEnd={() => {
                    setDragging(null);
                    setOver(null);
                    setSlot(null);
                  }}
                  onDragOver={(e) => {
                    if (!dragging || !carries(e)) return;
                    e.preventDefault();
                    const r = e.currentTarget.getBoundingClientRect();
                    const after = e.clientX > r.left + r.width / 2;
                    if (slot?.id !== item.id || slot.after !== after) setSlot({ id: item.id, after });
                  }}
                  onDrop={(e) => {
                    const ids = e.dataTransfer.getData(CARD_DRAG_TYPE).split(",").filter(Boolean);
                    const after = slot?.id === item.id ? slot.after : false;
                    setSlot(null);
                    if (ids.length) void reorder(ids, item.id, after);
                  }}
                >
                  {slot?.id === item.id && dragging && (
                    // The line where the dragged tiles will land, in the gap beside this one.
                    <span aria-hidden className="pointer-events-none absolute top-0 z-10 w-0.5 rounded-full bg-nia-blue" style={{ height: final ? "100%" : size.h, [slot.after ? "right" : "left"]: -((final ? 4 : GAP) / 2) - 1 }} />
                  )}
                  <button
                    type="button"
                    data-open
                    aria-label={choosing ? `${on ? "Deselect" : "Select"} ${item.name}` : `Open ${item.name}`}
                    onClick={(e) => onTile(e, item, i)}
                    className={cn("relative block w-full overflow-hidden bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50", final ? "aspect-[3/4] rounded-sm" : "rounded-lg", on && "ring-3 ring-nia-blue ring-inset")}
                    style={final ? undefined : { height: size.h }}
                  >
                    {item.thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.thumb} alt="" loading="lazy" draggable={false} onLoad={(e) => measured(item.id, e.currentTarget)} className="size-full object-cover transition-transform duration-base ease-out group-hover:scale-[1.03]" />
                    ) : item.file ? (
                      <span className="flex size-full items-center justify-center">
                        <PageIcon name={item.file.name} kind={item.file.kind} size={44} />
                      </span>
                    ) : null}
                    {item.label && <span className="absolute top-1.5 left-1.5 max-w-[calc(100%-2.5rem)] truncate rounded-full bg-card/90 px-2 py-0.5 text-meta font-semibold text-foreground">{item.label}</span>}
                    {item.play && (
                      <span aria-hidden className="absolute right-1.5 bottom-1.5 flex size-7 items-center justify-center rounded-full bg-black/55 text-white">
                        <Play className="ml-0.5 size-3.5 fill-current" />
                      </span>
                    )}
                  </button>
                  {canEdit && (
                    // The circle that selects without opening (shown on hover, and while choosing).
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label={`${on ? "Deselect" : "Select"} ${item.name}`}
                      onClick={() => {
                        toggle(item.id);
                        anchor.current = i;
                      }}
                      className={cn(
                        "absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full border-2 outline-none transition-opacity duration-fast",
                        on ? "border-nia-blue bg-nia-blue text-nia-blue-foreground" : "border-white bg-black/25",
                        on || choosing ? "opacity-100" : "opacity-0 group-hover:opacity-100 pointer-coarse:hidden",
                      )}
                    >
                      {on && <Check aria-hidden className="size-3.5" />}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {box && <span aria-hidden className="pointer-events-none absolute rounded-sm border border-nia-blue bg-nia-blue/10" style={{ left: box.x, top: box.y, width: box.w, height: box.h }} />}
        </div>
      )}

      {choosing && (
        <div role="toolbar" aria-label={`Selected ${noun(2)}`} className="fixed inset-x-0 bottom-28 z-40 mx-auto flex w-fit max-w-[calc(100%-2rem)] flex-wrap items-center gap-2 rounded-full border border-border bg-card p-2 pl-4 shadow-elevation-2 lg:bottom-6">
          <span aria-live="polite" className="text-small font-semibold text-foreground tabular-nums">
            {picked.size} selected
          </span>
          <Button variant="ghost" size="compact" onClick={() => setPicked(new Set(shown.map((i) => i.id)))}>
            Select all
          </Button>
          {foldersOn && (
            <>
              <Select value="" disabled={!picked.size} onValueChange={(v) => void moveTo(pickedItems, v === "unsorted" ? null : v).then(clearPicked)}>
                <SelectTrigger aria-label="Move selected to" className="h-8 w-auto rounded-full text-small">
                  <SelectValue placeholder="Move to…" />
                </SelectTrigger>
                <SelectContent>
                  {(folders ?? []).map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.name}
                    </SelectItem>
                  ))}
                  <SelectItem value="unsorted">Unsorted</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="ghost" size="compact" disabled={!picked.size} onClick={() => setNaming({ folder: null, withSelection: true })}>
                New folder with these
              </Button>
            </>
          )}
          {pickedItems.some((i) => i.file) && (
            <Select value="" onValueChange={(v) => void retagMany(pickedItems.flatMap((i) => (i.file ? [i.file] : [])), v as FileTag).then(clearPicked)}>
              <SelectTrigger aria-label="Tag selected files as" className="h-8 w-auto rounded-full text-small">
                <SelectValue placeholder="Tag as…" />
              </SelectTrigger>
              <SelectContent>
                {TAGS.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button variant="ghost" size="compact" disabled={!picked.size} onClick={() => setConfirmBulk(true)}>
            Remove
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Clear the selection" onClick={clearPicked}>
            <X />
          </Button>
        </div>
      )}

      <AlertDialog open={confirmBulk} onOpenChange={setConfirmBulk}>
        <AlertDialogContent className="max-w-110 gap-4">
          <AlertDialogTitle className="text-left text-lg">
            Remove {picked.size} {noun(picked.size)}?
          </AlertDialogTitle>
          <AlertDialogDescription className="text-sm leading-normal text-muted-foreground">{final ? "They go to the project's archive, where they can be restored." : "Uploaded pictures go to the project's archive, where they can be restored. Explore titles and Instagram posts come off this project."}</AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              onClick={() => {
                setConfirmBulk(false);
                void removePicked();
              }}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {canEdit && <ArchiveButton projectId={projectId} onChanged={refresh} onRestored={restored} />}

      {currentFolder && (
        <AddFromAll
          open={adding}
          folder={currentFolder}
          items={ordered.filter((i) => folderOf(i.id) !== currentFolder.id)}
          folderName={(i) => folders?.find((f) => f.id === folderOf(i.id))?.name ?? null}
          noun={noun}
          onClose={() => setAdding(false)}
          onAdd={(list) => {
            setAdding(false);
            void moveTo(list, currentFolder.id);
          }}
        />
      )}

      <FolderNameDialog open={naming !== null} folder={naming?.folder ?? null} onClose={() => setNaming(null)} onSave={saveFolder} />

      <AlertDialog open={confirmRemove !== null} onOpenChange={(o) => !o && setConfirmRemove(null)}>
        <AlertDialogContent className="max-w-110 gap-4">
          <AlertDialogTitle className="text-left text-lg">Remove {confirmRemove?.name}?</AlertDialogTitle>
          <AlertDialogDescription className="text-sm leading-normal text-muted-foreground">Nothing in it is deleted: its {noun(2)} go back to Unsorted.</AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              onClick={() => {
                if (confirmRemove) void removeFolder(confirmRemove);
                setConfirmRemove(null);
              }}
            >
              Remove folder
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={open !== null} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent
          showCloseButton={false}
          className="flex h-[min(92svh,60rem)] max-w-[min(96vw,90rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(96vw,90rem)] lg:flex-row"
          onKeyDown={(e) => {
            if ((e.target as HTMLElement).closest("textarea, input, select, [role=combobox], iframe")) return;
            if (e.key === "ArrowRight") step(1);
            if (e.key === "ArrowLeft") step(-1);
            // Space again closes, as Quick Look does.
            if (e.key === " " && !(e.target instanceof HTMLButtonElement)) {
              e.preventDefault();
              setViewing(null);
            }
          }}
        >
          {open && (
            <>
              <div className="relative flex min-h-0 flex-1 items-center justify-center bg-black">
                <Stage key={open.id} item={open} />
                <button type="button" aria-label="Close" onClick={() => setViewing(null)} className="absolute top-3 left-3 flex size-9 items-center justify-center rounded-full bg-black/50 text-white outline-none hover:bg-black/70 focus-visible:ring-3 focus-visible:ring-white/50">
                  <X className="size-4" />
                </button>
                {shown.length > 1 && (
                  <>
                    <button type="button" aria-label="Previous" onClick={() => step(-1)} className="absolute top-1/2 left-3 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white outline-none hover:bg-black/70 focus-visible:ring-3 focus-visible:ring-white/50">
                      <ChevronLeft />
                    </button>
                    <button type="button" aria-label="Next" onClick={() => step(1)} className="absolute top-1/2 right-3 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white outline-none hover:bg-black/70 focus-visible:ring-3 focus-visible:ring-white/50">
                      <ChevronRight />
                    </button>
                    <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 text-caption text-white tabular-nums">
                      {(viewing ?? 0) + 1} of {shown.length}
                    </span>
                  </>
                )}
              </div>
              <ReferenceDetails
                key={open.id}
                item={open}
                note={place(open.id).note}
                by={names.get(place(open.id).by ?? "") ?? null}
                folder={folderOf(open.id)}
                folders={foldersOn ? (folders ?? []) : null}
                canEdit={canEdit}
                position={viewing ?? 0}
                count={shown.length}
                onFolder={(f) => void moveTo([open], f)}
                onTag={open.file ? (t) => void retag(open.file!, t) : undefined}
                onNote={(text) => void saveNote(open, text)}
                onMove={(by) => {
                  const to = shown[(viewing ?? 0) + by];
                  if (!to) return;
                  void reorder([open.id], to.id, by > 0).then(() => setViewing((v) => (v === null ? v : v + by)));
                }}
                onRemove={() => {
                  setViewing(null);
                  void removeItem(open);
                }}
              />
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

/** The viewer's picture, or what plays: Instagram's player, a trailer, a video or sound. */
function Stage({ item }: { item: Item }) {
  const [playing, setPlaying] = useState(false);
  const play = item.play;
  if (play?.kind === "video" && item.file?.url) return <video controls autoPlay preload="metadata" src={item.file.url} className="size-full object-contain" />;
  if (play?.kind === "audio" && item.file?.url) return <audio controls autoPlay preload="none" src={item.file.url} className="w-3/4" />;
  if (playing && play?.kind === "youtube")
    return (
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${play.id}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
        title={`${item.name}: trailer`}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        className="size-full bg-black"
      />
    );
  if (playing && play?.kind === "instagram") {
    // As the post's own page: Instagram's header (and a film's black bars) sit above the frame.
    const shape = play.frame ? play.aspect : Math.max(play.aspect, 4 / 5);
    const post = play.frame ? play.aspect / play.frame : 1;
    return (
      <div className="relative h-full max-h-full overflow-hidden" style={{ aspectRatio: shape }}>
        <iframe
          src={instagramEmbedFor(play.link)}
          title={`${item.name}, on Instagram`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          scrolling="no"
          className="absolute inset-x-0 w-full bg-foreground"
          style={{ top: `calc(var(--spacing) * -13.5 - ${((post - 1) / 2) * 100}%)`, height: `calc(${post * 100}% + var(--spacing) * 73.5)` }}
        />
      </div>
    );
  }
  return (
    <>
      {item.picture ? (
        // eslint-disable-next-line @next/next/no-img-element -- private files use short-lived links, which the image optimiser would cache
        <img src={item.picture} alt={item.name} className="max-h-full max-w-full object-contain" />
      ) : item.file ? (
        <PageIcon name={item.file.name} kind={item.file.kind} size={96} />
      ) : null}
      {(play?.kind === "youtube" || play?.kind === "instagram") && (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={play.kind === "youtube" ? `Play the trailer for ${item.name}` : `Play ${item.name}, from Instagram`}
          className="group absolute inset-0 flex items-center justify-center outline-none focus-visible:ring-3 focus-visible:ring-white/50 focus-visible:ring-inset"
        >
          <span className="flex size-16 items-center justify-center rounded-full bg-card/90 text-foreground shadow-card-hover transition-transform duration-fast ease-out group-hover:scale-105 motion-reduce:scale-100!">
            <Play aria-hidden className="ml-1 size-6 fill-current" />
          </span>
        </button>
      )}
    </>
  );
}

/** The viewer's side: where it's from, its folder and note, and what can be done with it. */
function ReferenceDetails({
  item,
  note,
  by,
  folder,
  folders,
  canEdit,
  position,
  count,
  onFolder,
  onTag,
  onNote,
  onMove,
  onRemove,
}: {
  item: Item;
  note: string | null;
  /** Who added it, by name ("you" for this person). */
  by: string | null;
  folder: string | null;
  /** Null when folders aren't switched on yet. */
  folders: Folder[] | null;
  canEdit: boolean;
  position: number;
  count: number;
  onFolder: (folder: string | null) => void;
  /** An uploaded file's tag (reference, raw, work in progress, final, brief). */
  onTag?: (tag: FileTag) => void;
  onNote: (text: string) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}) {
  const label = "text-small font-bold text-muted-foreground";
  return (
    <aside className="flex w-full shrink-0 flex-col gap-5 overflow-y-auto border-t border-border p-6 lg:w-88 lg:border-t-0 lg:border-l">
      <div className="flex flex-col gap-1">
        <DialogTitle className="text-subtitle font-semibold break-words text-foreground">{item.name}</DialogTitle>
        <DialogDescription className="text-small text-muted-foreground">
          {item.source}
          {by && ` · added by ${by}`}
        </DialogDescription>
      </div>

      {folders && (
        <div className="flex flex-col gap-2">
          <span id="reference-folder" className={label}>
            Folder
          </span>
          {canEdit ? (
            <Select value={folder ?? "unsorted"} onValueChange={(v) => onFolder(v === "unsorted" ? null : v)}>
              <SelectTrigger aria-labelledby="reference-folder" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unsorted">Unsorted</SelectItem>
                {folders.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <span className="text-sm text-foreground">{folders.find((f) => f.id === folder)?.name ?? "Unsorted"}</span>
          )}
        </div>
      )}

      {item.file && (
        <div className="flex flex-col gap-2">
          <span id="reference-tag" className={label}>
            Tag
          </span>
          {canEdit && onTag ? (
            <Select value={item.file.tag ?? undefined} onValueChange={(v) => onTag(v as FileTag)}>
              <SelectTrigger aria-labelledby="reference-tag" className="w-full">
                <SelectValue placeholder="Untagged" />
              </SelectTrigger>
              <SelectContent>
                {TAGS.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <span className="text-sm text-foreground">{TAGS.find((t) => t.value === item.file?.tag)?.label ?? "Untagged"}</span>
          )}
        </div>
      )}

      {canEdit ? (
        <div className="flex flex-col gap-2">
          <label htmlFor="reference-note" className={label}>
            Note
          </label>
          <Textarea id="reference-note" defaultValue={note ?? ""} placeholder="What to take from it" rows={4} maxLength={1000} onBlur={(e) => onNote(e.target.value)} className="resize-none" />
        </div>
      ) : note ? (
        <div className="flex flex-col gap-2">
          <span className={label}>Note</span>
          <p className="text-sm whitespace-pre-line text-foreground">{note}</p>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {item.file?.kind === "document" && item.file.url && (
          <Button asChild variant="outline" size="compact">
            <a href={item.file.url} target="_blank" rel="noreferrer">
              Open <ArrowUpRight aria-hidden />
            </a>
          </Button>
        )}
        {item.link &&
          (item.file ? (
            <Button asChild variant="outline" size="compact">
              <a href={item.link.href}>
                <Download aria-hidden /> {item.link.label}
              </a>
            </Button>
          ) : (
            <Button asChild variant="outline" size="compact">
              <Link href={item.link.href}>
                {item.link.label} <ArrowUpRight aria-hidden />
              </Link>
            </Button>
          ))}
      </div>

      {canEdit && (
        <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border pt-4">
          <Button variant="ghost" size="compact" disabled={position === 0} onClick={() => onMove(-1)}>
            Move earlier
          </Button>
          <Button variant="ghost" size="compact" disabled={position >= count - 1} onClick={() => onMove(1)}>
            Move later
          </Button>
          <Button variant="ghost" size="compact" className="ml-auto text-muted-foreground" onClick={onRemove}>
            {item.file ? "Archive" : "Remove"}
          </Button>
        </div>
      )}
    </aside>
  );
}

/** Add from All: pick things already in the gallery to go into a folder (each sits in one folder, so
 * one in another folder moves). */
function AddFromAll({ open, folder, items, folderName, noun, onClose, onAdd }: { open: boolean; folder: Folder; items: Item[]; folderName: (item: Item) => string | null; noun: (n: number) => string; onClose: () => void; onAdd: (list: Item[]) => void }) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setPicked((was) => {
      const next = new Set(was);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const list = items.filter((i) => picked.has(i.id));
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          setPicked(new Set());
          onClose();
        }
      }}
    >
      <DialogContent className="flex max-h-[min(88svh,48rem)] max-w-[min(94vw,52rem)] flex-col gap-4 sm:max-w-[min(94vw,52rem)]">
        <DialogTitle className="text-lg font-semibold">Add to {folder.name}</DialogTitle>
        <DialogDescription className="sr-only">Pick from everything in All. Something already in another folder moves here.</DialogDescription>
        {items.length === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">Everything is already in {folder.name}.</p>
        ) : (
          <ul aria-label={`Pick ${noun(2)}`} className="grid min-h-0 grid-cols-3 gap-1 overflow-y-auto sm:grid-cols-5">
            {items.map((item) => {
              const on = picked.has(item.id);
              const elsewhere = folderName(item);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    aria-label={`${item.name}${elsewhere ? `, in ${elsewhere}` : ""}`}
                    onClick={() => toggle(item.id)}
                    className={cn("relative block aspect-[3/4] w-full overflow-hidden rounded-sm bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50", on && "ring-3 ring-nia-blue ring-inset")}
                  >
                    {item.thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.thumb} alt="" loading="lazy" draggable={false} className="size-full object-cover" />
                    ) : item.file ? (
                      <span className="flex size-full items-center justify-center">
                        <PageIcon name={item.file.name} kind={item.file.kind} size={36} />
                      </span>
                    ) : null}
                    {elsewhere && <span className="absolute bottom-1.5 left-1.5 max-w-[calc(100%-0.75rem)] truncate rounded-full bg-card/90 px-2 py-0.5 text-meta font-semibold text-foreground">{elsewhere}</span>}
                    <span className={cn("absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full border-2", on ? "border-nia-blue bg-nia-blue text-nia-blue-foreground" : "border-white bg-black/25")}>{on && <Check aria-hidden className="size-3.5" />}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex items-center justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!list.length}
            onClick={() => {
              setPicked(new Set());
              onAdd(list);
            }}
          >
            {list.length ? `Add ${list.length}` : "Add"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Naming a new folder, or renaming one. */
function FolderNameDialog({ open, folder, onClose, onSave }: { open: boolean; folder: Folder | null; onClose: () => void; onSave: (name: string) => Promise<boolean | undefined> }) {
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-100 gap-4">
        <DialogTitle className="text-lg font-semibold">{folder ? "Rename folder" : "New folder"}</DialogTitle>
        <DialogDescription className="sr-only">{folder ? `A new name for ${folder.name}.` : "A name for the new folder, such as Lighting or Wardrobe."}</DialogDescription>
        <form
          className="flex flex-col gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            const ok = await onSave(input.current?.value ?? "");
            setBusy(false);
            if (ok) onClose();
          }}
        >
          <Input key={folder?.id ?? "new"} ref={input} aria-label="Folder name" defaultValue={folder?.name ?? ""} placeholder="Lighting, wardrobe, location…" maxLength={60} autoFocus required />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {folder ? "Rename" : "Make folder"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
