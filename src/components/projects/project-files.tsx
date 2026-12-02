"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { Archive, ArchiveRestore, Check, ChevronLeft, ChevronRight, Download, Upload as UpIcon, X } from "lucide-react";
import { toast } from "sonner";

import { pdfFirstPage } from "@/lib/pdf-preview";
import type { FileKind, FileTag, ProjectFile } from "@/lib/projects-data";
import { timeAgo } from "@/lib/projects";
import { createClient } from "@/lib/supabase/client";
import { recordEvent } from "@/lib/product-events";
import { projectLimited } from "@/lib/plan-client";
import { FREE_LIMITS } from "@/lib/plans";
import { cn } from "@/lib/utils";
import { playSound } from "@/lib/sounds";
import { Button } from "@/components/ui/button";
import { openUpgrade } from "@/components/nia/upgrade-dialog";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SegmentedControl } from "@/components/nia/segmented-control";
import { FileShareButton } from "./file-share-button";
import { AttachmentRow, type AttachmentStatus } from "@/components/nia/attachment-row";
import { motionTokens } from "@/components/arc/motion-tokens";
import { DeleteButton } from "@/components/arc/delete-button/delete-button";

// Files on a project (BUILD_PLAN 2.4, Ika 2026-10-19): upload stills, documents, voice memos and
// video, tagged by what they are for (references, raw files, work in progress, final assets,
// briefs & paperwork) and shown by kind within each tag; a PDF's first page is its cover. The
// upload box is adapted from Bencho's Upload dropzone (MIT licence, bencho.dev/licence) for real
// files: a filled box with no edge that grows a little and lifts its arrow while a file is
// carried over it, each upload with its file icon, a rolling percentage and a bar, then a tick;
// a file over the limit shakes the box and says so. Reading files to autofill is parked (Ika:
// costs money); this stores and organises them.

const MAX_MB = 50;
const ACCEPT = "image/*,audio/*,video/mp4,video/quicktime,video/webm,.pdf,.txt,.md,.csv,.rtf,.doc,.docx,.xls,.xlsx,.ppt,.pptx";

// What each file is for (Ika, 2026-10-19); new uploads get the usual one for their kind.
export const TAGS: { value: FileTag; label: string; plural: string }[] = [
  { value: "reference", label: "Reference", plural: "References" },
  { value: "raw", label: "Raw file", plural: "Raw files" },
  { value: "wip", label: "Work in progress", plural: "Work in progress" },
  { value: "final", label: "Final asset", plural: "Final assets" },
  { value: "brief", label: "Brief & paperwork", plural: "Briefs & paperwork" },
];
const AUTO_TAG: Record<FileKind, FileTag> = { image: "reference", document: "brief", audio: "raw", video: "raw" };

const kindOf = (mime: string): FileKind =>
  mime.startsWith("image/") ? "image" : mime.startsWith("audio/") ? "audio" : mime.startsWith("video/") ? "video" : "document";

/** "4.2 MB", "380 KB". */
const size = (bytes: number) => (bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`);

const extension = (name: string) => (name.includes(".") ? name.split(".").pop()!.slice(0, 4).toUpperCase() : "FILE");

// The label colour carries the kind before the word is read (Bencho, after Untitled UI); Nia's
// own colours: ink for documents, teal stills, blue audio, rust video.
const TINT: Record<FileKind, string> = { document: "var(--foreground)", image: "var(--chart-2)", audio: "var(--nia-blue)", video: "var(--chart-3)" };

/** A rounded page with a folded corner and the extension on a coloured label (Bencho). */
export function PageIcon({ name, kind, size: px = 36 }: { name: string; kind: FileKind; size?: number }) {
  return (
    <svg width={px} height={px} viewBox="0 0 40 40" fill="none" aria-hidden className="shrink-0">
      <path
        d="M7.75 4A3.25 3.25 0 0 1 11 .75h16c.121 0 .238.048.323.134l10.793 10.793a.46.46 0 0 1 .134.323v24A3.25 3.25 0 0 1 35 39.25H11A3.25 3.25 0 0 1 7.75 36z"
        className="fill-background stroke-border"
        strokeWidth="1.5"
      />
      <path d="M27 .5V8a4 4 0 0 0 4 4h7.5" className="stroke-border" strokeWidth="1.5" />
      <rect width="29" height="16" x="1" y="18" rx="8" style={{ fill: TINT[kind] }} />
      <text x="15.5" y="29.1" textAnchor="middle" fontSize="8" fontWeight="700" className="fill-background font-sans">
        {extension(name)}
      </text>
    </svg>
  );
}

/** The percentage rolls digit by digit rather than jumping (Bencho). */
function Roll({ value }: { value: number }) {
  const digits = String(Math.round(value));
  return (
    <span className="inline-flex tabular-nums" aria-label={`${digits}%`}>
      {digits.split("").map((d, i) => (
        <span key={digits.length - i} className="inline-block h-[1em] overflow-hidden leading-none">
          <span className="flex flex-col transition-transform duration-fast ease-out" style={{ transform: `translateY(${-Number(d)}em)` }}>
            {"0123456789".split("").map((n) => (
              <span key={n} className="h-[1em] leading-none">
                {n}
              </span>
            ))}
          </span>
        </span>
      ))}
      %
    </span>
  );
}

type Upload = {
  key: string;
  name: string;
  kind: FileKind;
  bytes: number;
  progress: number;
  status: AttachmentStatus;
  error?: string;
  /** Kept so a failed upload can be tried again. */
  file: File;
  /** A local copy of a picture or voice memo, for its preview; freed when the row goes. */
  url?: string;
};

/** Sends one file to the private bucket with progress (the Supabase library has no progress). */
function send(file: File, path: string, token: string, onProgress: (p: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/project-files/${path}`);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(JSON.parse(xhr.responseText || "{}").message || `Upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error("Upload failed. Check your connection."));
    xhr.send(file);
  });
}

// A smaller copy of a picture (1,600px on its longest side, JPEG) for grids, the viewer, the share
// page and portfolios, so the original is fetched only to download it (Ika, 2026-11-14: Supabase's
// free plan, 5 GB of egress a month). Null when the browser can't read it, it's animated or vector,
// or it's already small.
async function imagePreview(file: File): Promise<Blob | null> {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") return null;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 500_000) {
      bitmap.close();
      return null;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.fillStyle = "white"; // transparent PNGs on white, as JPEG has no transparency
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
  } catch {
    return null;
  }
}

/**
 * Uploads one file to a project: the file, a smaller copy of a picture or a first-page picture for a
 * PDF (best effort: a locked PDF just shows its icon), then its record with a tag. Used by the upload box, the
 * New project form (audit #12) and a shot list's pictures. Returns the file's id; throws with a readable message if it fails.
 */
export async function uploadProjectFile(projectId: string, file: File, token: string, tag: FileTag | "auto" = "auto", onProgress: (p: number) => void = () => {}, key: string = crypto.randomUUID(), folderId: string | null = null) {
  const supabase = createClient();
  const kind = kindOf(file.type);
  const safe = file.name.replace(/[^\w.\-]+/g, "-").slice(-120) || "file";
  const path = `${projectId}/${key}-${safe}`;
  await send(file, path, token, onProgress);
  let thumb: string | null = null;
  if (kind === "image") {
    const small = await imagePreview(file);
    if (small) {
      const thumbPath = `${projectId}/${key}-preview.jpg`;
      const { error: thumbError } = await supabase.storage.from("project-files").upload(thumbPath, small, { contentType: "image/jpeg" });
      if (!thumbError) thumb = thumbPath;
    }
  } else if (file.type === "application/pdf") {
    const picture = await pdfFirstPage(file);
    if (picture) {
      const thumbPath = `${projectId}/${key}-preview.png`;
      const { error: thumbError } = await supabase.storage.from("project-files").upload(thumbPath, picture, { contentType: "image/png" });
      if (!thumbError) thumb = thumbPath;
    }
  }
  const { data, error } = await supabase
    .from("project_files")
    .insert({
      project_id: projectId,
      name: file.name.slice(0, 255),
      path,
      mime: file.type,
      size: file.size,
      kind,
      tag: tag === "auto" ? AUTO_TAG[kind] : tag,
      thumb_path: thumb,
      // Into a reference folder (PR1); left out otherwise, so uploads work before its migration.
      ...(folderId ? { folder_id: folderId } : {}),
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  recordEvent("file_uploaded", { projectId, props: { kind } });
  // The new file's id (a shot list keeps it in its Reference column).
  return data.id as string;
}

export const MAX_UPLOAD_MB = MAX_MB;
export { ACCEPT as UPLOAD_ACCEPT };

/** The upload box. `tag`: what new files are tagged ("auto" picks by kind). Also used by Add document. */
export function Dropzone({ projectId, onUploaded, tag = "auto", accept = ACCEPT, hint, folderId = null, compact = false }: { projectId: string; /** How many of the files went in. */ onUploaded: (count: number) => void; tag?: FileTag | "auto"; accept?: string; hint?: string; /** A reference folder new files go into. */ folderId?: string | null; /** One line instead of a panel (References' always-open bar, UX25). */ compact?: boolean }) {
  const reduced = useReducedMotion() ?? false;
  const input = useRef<HTMLInputElement>(null);
  // Each refusal replays the shake (a new key restarts it).
  const [shakes, setShakes] = useState(0);
  const [over, setOver] = useState(false);
  const [refuse, setRefuse] = useState<string | null>(null);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const depth = useRef(0);
  // Free projects take files up to 25 MB on the live site; paid plans up to the bucket's 50 MB.
  const [limitMb, setLimitMb] = useState<number>(MAX_MB);
  useEffect(() => {
    let live = true;
    void projectLimited(createClient(), projectId).then((limited) => live && setLimitMb(limited ? FREE_LIMITS.uploadMb : MAX_MB));
    return () => {
      live = false;
    };
  }, [projectId]);

  // Free the local previews when the box goes.
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const owned = urls.current;
    return () => owned.forEach((url) => URL.revokeObjectURL(url));
  }, []);
  const drop = (key: string) =>
    setUploads((list) => {
      const gone = list.find((u) => u.key === key);
      if (gone?.url) {
        URL.revokeObjectURL(gone.url);
        urls.current.delete(gone.url);
      }
      return list.filter((u) => u.key !== key);
    });
  const set = (key: string, patch: Partial<Upload>) => setUploads((list) => list.map((u) => (u.key === key ? { ...u, ...patch } : u)));

  // Sends one row's file. A failure stays in the list with its reason, to try again or remove.
  const send = async (up: Upload, token: string) => {
    try {
      await uploadProjectFile(projectId, up.file, token, tag, (p) => set(up.key, { progress: p }), up.key, folderId);
      set(up.key, { progress: 1, status: "done" });
      // Each finished row ticks, then leaves.
      window.setTimeout(() => drop(up.key), 1500);
      return true;
    } catch (e) {
      set(up.key, { status: "failed", error: e instanceof Error ? e.message : "Couldn't upload" });
      playSound("problem");
      return false;
    }
  };
  const token = async () => {
    const {
      data: { session },
    } = await createClient().auth.getSession();
    if (!session) toast.error("Sign in again to upload.");
    return session?.access_token ?? null;
  };

  const take = async (files: File[]) => {
    const tooBig = files.filter((f) => f.size > limitMb * 1e6);
    const ok = files.filter((f) => f.size <= limitMb * 1e6);
    if (tooBig.length) {
      setRefuse(tooBig.length === 1 ? `${tooBig[0].name} is over ${limitMb} MB` : `${tooBig.length} files are over ${limitMb} MB`);
      playSound("problem");
      if (!reduced) setShakes((n) => n + 1);
      window.setTimeout(() => setRefuse(null), 2400);
      // Within what a paid plan takes: offer the upgrade.
      if (limitMb < MAX_MB && tooBig.some((f) => f.size <= MAX_MB * 1e6)) openUpgrade("upload");
    }
    if (!ok.length) return;
    const access = await token();
    if (!access) return;
    const batch: Upload[] = ok.map((file) => {
      const kind = kindOf(file.type);
      const url = kind === "image" || kind === "audio" ? URL.createObjectURL(file) : undefined;
      if (url) urls.current.add(url);
      return { key: crypto.randomUUID(), name: file.name, kind, bytes: file.size, progress: 0, status: "uploading", file, url };
    });
    setUploads((list) => [...list, ...batch]);
    const went = await Promise.all(batch.map((up) => send(up, access)));
    onUploaded(went.filter(Boolean).length);
  };

  const retry = async (up: Upload) => {
    const access = await token();
    if (!access) return;
    set(up.key, { status: "uploading", progress: 0, error: undefined });
    if (await send(up, access)) onUploaded(1);
  };

  return (
    <div className="flex flex-col gap-2">
      <input ref={input} type="file" multiple accept={accept} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { void take([...(e.target.files ?? [])]); e.target.value = ""; }} />
      <m.div key={shakes} initial={{ x: 0 }} animate={shakes ? { x: [0, -7, 6, -4, 2, 0] } : { x: 0 }} transition={{ duration: 0.42 }}>
      {/* beUI's dropzone (Ika, 2026-11-29): a grey sleeve around a white well with a dashed edge;
          a file carried over it darkens the edge and lifts the arrow before it's let go. */}
      <m.button
        type="button"
        data-dragging={over}
        onClick={() => input.current?.click()}
        onDragEnter={(e) => { e.preventDefault(); depth.current += 1; setOver(true); }}
        onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; }}
        onDragLeave={() => { depth.current -= 1; if (depth.current <= 0) setOver(false); }}
        onDrop={(e) => { e.preventDefault(); depth.current = 0; setOver(false); void take([...e.dataTransfer.files]); }}
        aria-describedby="upload-limit"
        animate={reduced ? undefined : { scale: over ? 1.006 : 1 }}
        whileTap={reduced ? undefined : { scale: 0.995 }}
        transition={motionTokens.spring.snappy}
        className={cn(
          "group relative isolate flex w-full items-center overflow-hidden bg-muted/65 p-2 outline-none transition-colors duration-base hover:bg-muted/85 focus-visible:ring-3 focus-visible:ring-ring/50 data-[dragging=true]:bg-muted",
          compact ? "min-h-12 flex-row gap-3 rounded-full py-1.5 pr-5 pl-2.5 text-left" : "min-h-40 flex-col justify-center rounded-3xl text-center",
          refuse && "bg-destructive/8 hover:bg-destructive/8",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "absolute inset-1.5 -z-10 border border-dashed border-muted-foreground/25 bg-background transition-[border-color,background-color] duration-base group-hover:border-muted-foreground/45 group-data-[dragging=true]:border-foreground/65 group-data-[dragging=true]:bg-muted/20",
            compact ? "rounded-full" : "rounded-2xl",
            refuse && "border-destructive/40",
          )}
        />
        <m.span
          aria-hidden
          animate={reduced ? undefined : { y: over ? -4 : 0, scale: over ? 1.08 : 1 }}
          transition={motionTokens.spring.snappy}
          className={cn(
            "grid shrink-0 place-items-center rounded-full bg-muted text-foreground transition-colors duration-base group-data-[dragging=true]:bg-nia-blue group-data-[dragging=true]:text-nia-blue-foreground",
            compact ? "size-8" : "mb-3 size-11",
          )}
        >
          <UpIcon className="size-4.5" />
        </m.span>
        <span aria-live="polite" className={cn("text-sm font-semibold", refuse ? "text-destructive" : "text-foreground")}>
          {refuse ?? (over ? "Drop to upload" : compact ? "Drop files or choose" : "Drag and drop, or choose files")}
        </span>
        <span id="upload-limit" className={cn("text-caption text-muted-foreground", compact ? "ml-auto hidden truncate sm:block" : "mt-1")}>
          {hint ?? "Stills, PDFs and documents, voice memos, video"} · up to {MAX_MB} MB each
        </span>
      </m.button>
      </m.div>
      {uploads.length > 0 && (
        <ul className="flex flex-col gap-2" aria-label="Uploading">
          <AnimatePresence initial={false}>
            {uploads.map((u, index) => (
              <AttachmentRow
                key={u.key}
                name={u.name}
                icon={<PageIcon name={u.name} kind={u.kind} size={28} />}
                meta={u.status === "done" ? `${size(u.bytes)} · Uploaded` : <>{size(u.bytes)} · <Roll value={u.progress * 100} /></>}
                status={u.status}
                progress={u.progress}
                error={u.error}
                pictureUrl={u.kind === "image" ? u.url : undefined}
                audioUrl={u.kind === "audio" ? u.url : undefined}
                arrival={index}
                reduce={reduced}
                onRetry={() => void retry(u)}
                onRemove={() => drop(u.key)}
              />
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}

/** A tag on a file, changeable by editors from a small menu. */
function TagMenu({ file, canEdit, onChange }: { file: ProjectFile; canEdit: boolean; onChange: (tag: FileTag) => void }) {
  const label = TAGS.find((t) => t.value === file.tag)?.label ?? "Untagged";
  if (!canEdit) return <span className="rounded-full bg-muted px-2 py-0.5 text-micro font-semibold text-muted-foreground">{label}</span>;
  return (
    <Select value={file.tag ?? ""} onValueChange={(v) => onChange(v as FileTag)}>
      <SelectTrigger aria-label={`Tag for ${file.name}: ${label}`} className="h-6 w-auto gap-1 rounded-full border-0 bg-muted px-2 py-0 text-micro font-semibold text-muted-foreground shadow-none hover:text-foreground data-[size=default]:h-6 [&_svg]:size-3">
        <SelectValue placeholder="Untagged">{label}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {TAGS.map((t) => (
          <SelectItem key={t.value} value={t.value}>
            {t.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

type Tab = "all" | FileTag;

// Final assets sit apart, under the project's description (Ika, 2026-10-22); Files & references
// holds everything else.
const isFinal = (file: ProjectFile) => file.tag === "final";

/** A project's files as shown: archiving and retagging take effect at once, then the page reloads. */
export function useProjectFiles(files: ProjectFile[]) {
  const router = useRouter();
  const [removed, setRemoved] = useState<string[]>([]);
  const [retagged, setRetagged] = useState<Record<string, FileTag>>({});

  const live = files.filter((f) => !removed.includes(f.id)).map((f) => (retagged[f.id] ? { ...f, tag: retagged[f.id] } : f));

  const remove = async (file: ProjectFile) => {
    setRemoved((r) => [...r, file.id]);
    const { error } = await createClient().rpc("remove_project_file", { file_id: file.id });
    if (error) {
      setRemoved((r) => r.filter((id) => id !== file.id));
      return void toast.error(`Couldn't archive ${file.name}: ${error.message}`);
    }
    toast.success(`${file.name} moved to the archive`, {
      action: { label: "Undo", onClick: () => void restore(file.id, file.name) },
    });
    router.refresh();
  };

  const restore = async (id: string, name: string) => {
    const { error } = await createClient().rpc("restore_project_file", { file_id: id });
    if (error) return void toast.error(`Couldn't restore ${name}: ${error.message}`);
    setRemoved((r) => r.filter((x) => x !== id));
    toast.success(`${name} is back`);
    router.refresh();
  };

  const retag = async (file: ProjectFile, tag: FileTag) => {
    setRetagged((r) => ({ ...r, [file.id]: tag }));
    const { error } = await createClient().from("project_files").update({ tag }).eq("id", file.id);
    if (error) {
      setRetagged((r) => {
        const next = { ...r };
        delete next[file.id];
        return next;
      });
      return void toast.error(`Couldn't tag ${file.name}: ${error.message}`);
    }
    router.refresh();
  };

  // Several files at once (Ika, 2026-11-14: "select a range or set as final assets"), with Undo.
  const retagMany = async (list: ProjectFile[], tag: FileTag) => {
    if (!list.length) return;
    const before = Object.fromEntries(list.map((f) => [f.id, f.tag] as const));
    setRetagged((r) => ({ ...r, ...Object.fromEntries(list.map((f) => [f.id, tag] as const)) }));
    const { error } = await createClient().from("project_files").update({ tag }).in("id", list.map((f) => f.id));
    if (error) {
      setRetagged((r) => {
        const next = { ...r };
        list.forEach((f) => delete next[f.id]);
        return next;
      });
      return void toast.error(`Couldn't tag those files: ${error.message}`);
    }
    const label = TAGS.find((t) => t.value === tag)?.label.toLowerCase() ?? tag;
    toast.success(`${list.length} ${list.length === 1 ? "file" : "files"} tagged ${label}`, {
      action: {
        label: "Undo",
        onClick: () => {
          const groups = new Map<FileTag | null, string[]>();
          list.forEach((f) => groups.set(before[f.id], [...(groups.get(before[f.id]) ?? []), f.id]));
          void Promise.all([...groups].map(([t, ids]) => createClient().from("project_files").update({ tag: t }).in("id", ids))).then(() => {
            setRetagged((r) => {
              const next = { ...r };
              list.forEach((f) => {
                const was = before[f.id];
                if (was) next[f.id] = was;
                else delete next[f.id];
              });
              return next;
            });
            router.refresh();
          });
        },
      },
    });
    router.refresh();
  };

  return { live, remove, retag, retagMany, refresh: () => router.refresh(), restored: (id: string) => setRemoved((r) => r.filter((x) => x !== id)) };
}

/** Picking files to tag together: on while selecting, which are picked, and picking one (Shift for a range). */
type Picking = { picked: Set<string>; pick: (file: ProjectFile, range: boolean) => void };

/** Files by kind: stills as a mood board (with a viewer), documents as covers, audio, video. */
function FileGroups({ files, canEdit, now, remove, retag, picking }: { files: ProjectFile[]; canEdit: boolean; now: number; remove: (file: ProjectFile) => void; retag: (file: ProjectFile, tag: FileTag) => void; picking?: Picking | null }) {
  const [viewing, setViewing] = useState<number | null>(null);
  // While selecting, a layer over each file picks it instead of opening it.
  const pickLayer = (file: ProjectFile) => {
    if (!picking) return null;
    const on = picking.picked.has(file.id);
    return (
      <button
        type="button"
        aria-pressed={on}
        aria-label={`Select ${file.name}`}
        onClick={(e) => picking.pick(file, e.shiftKey)}
        className={cn("absolute inset-0 z-10 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50", on ? "bg-nia-blue/15 ring-3 ring-nia-blue" : "hover:bg-foreground/5")}
      >
        <span className={cn("absolute top-2 right-2 flex size-6 items-center justify-center rounded-full border-2", on ? "border-nia-blue bg-nia-blue text-nia-blue-foreground" : "border-white bg-black/20")}>
          {on && <Check aria-hidden className="size-3.5" />}
        </span>
      </button>
    );
  };
  const of = (kind: FileKind) => files.filter((f) => f.kind === kind);
  const stills = of("image");

  const actions = (file: ProjectFile) => (
    <span className="flex shrink-0 items-center gap-1">
      <FileShareButton file={file} tab="overview" />
      {file.url && (
        <Button asChild variant="ghost" size="icon-sm" aria-label={`Download ${file.name}`}>
          <a href={`${file.url}&download=${encodeURIComponent(file.name)}`}>
            <Download />
          </a>
        </Button>
      )}
      {canEdit && (
        <Button variant="ghost" size="icon-sm" aria-label={`Archive ${file.name}`} onClick={() => remove(file)}>
          <Archive />
        </Button>
      )}
    </span>
  );

  const meta = (file: ProjectFile) => (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <TagMenu file={file} canEdit={canEdit} onChange={(t) => retag(file, t)} />
      <span className="text-caption text-muted-foreground">
        {size(file.size)} · {timeAgo(file.createdAt, now)}
      </span>
    </span>
  );

  const row = (file: ProjectFile, extra?: React.ReactNode) => (
    <li key={file.id} className="relative flex flex-col gap-2 rounded-xl border border-border bg-card p-3 has-[[aria-expanded=true]]:z-40">
      {pickLayer(file)}
      <div className="flex items-center gap-3">
        <PageIcon name={file.name} kind={file.kind} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          {file.url ? (
            <a href={file.url} target="_blank" rel="noreferrer" className="truncate text-sm font-semibold text-foreground hover:underline">
              {file.name}
            </a>
          ) : (
            <span className="truncate text-sm font-semibold text-foreground">{file.name}</span>
          )}
          {meta(file)}
        </span>
        {actions(file)}
      </div>
      {extra}
    </li>
  );

  const group = (title: string, count: number, body: React.ReactNode) =>
    count > 0 && (
      <div className="flex flex-col gap-2">
        <h3 className="text-small font-bold text-muted-foreground">
          {title} · {count}
        </h3>
        {body}
      </div>
    );

  return (
    <>
      {group(
        "Stills",
        stills.length,
        // Stills keep their own shape, like a mood board.
        <ul className="grid grid-cols-2 items-start gap-2.5 sm:grid-cols-3">
          {stills.map((file, i) => (
            <li key={file.id} className="group relative">
              {pickLayer(file)}
              <button type="button" aria-label={`Open ${file.name}`} onClick={() => setViewing(i)} className="block w-full overflow-hidden rounded-lg bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                {/* eslint-disable-next-line @next/next/no-img-element -- private files use short-lived links, which the image optimiser would cache */}
                {file.url && <img src={file.thumbUrl ?? file.url} alt={file.name} loading="lazy" className="h-auto w-full transition-transform duration-base ease-out group-hover:scale-[1.02]" />}
              </button>
              <span className="pointer-events-none absolute inset-x-1.5 top-1.5 flex items-start justify-between gap-1">
                <span className="pointer-events-auto rounded-full bg-card/90 shadow-sm">
                  <TagMenu file={file} canEdit={canEdit} onChange={(t) => retag(file, t)} />
                </span>
                {/* Pointing devices only: phones can't hover, so the viewer carries these there. */}
                <span className="pointer-events-auto rounded-lg bg-card/90 opacity-0 shadow-sm transition-opacity duration-fast group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:hidden">{actions(file)}</span>
              </span>
            </li>
          ))}
        </ul>,
      )}
      {group(
        "Documents",
        of("document").length,
        // Documents as covers: the first page where there is one, otherwise the file's icon.
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {of("document").map((file) => (
            <li key={file.id} className="group relative flex min-w-0 flex-col gap-2 has-[[aria-expanded=true]]:z-40">
              {pickLayer(file)}
              <a
                href={file.url ?? undefined}
                target="_blank"
                rel="noreferrer"
                aria-label={`Open ${file.name}`}
                className="relative flex aspect-[3/4] items-center justify-center overflow-hidden rounded-lg border border-border bg-nia-panel outline-none transition-[box-shadow,border-color] duration-base ease-out hover:border-ring hover:shadow-card focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {file.thumbUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- see above
                  <img src={file.thumbUrl} alt="" loading="lazy" className="size-full object-cover object-top" />
                ) : (
                  <PageIcon name={file.name} kind={file.kind} size={56} />
                )}
              </a>
              <div className="flex items-start gap-1">
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate text-sm font-semibold text-foreground">{file.name}</span>
                  {meta(file)}
                </span>
                {actions(file)}
              </div>
            </li>
          ))}
        </ul>,
      )}
      {group("Audio", of("audio").length, <ul className="flex flex-col gap-2">{of("audio").map((f) => row(f, f.url && <audio controls preload="none" src={f.url} className="h-9 w-full" />))}</ul>)}
      {group("Video", of("video").length, <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">{of("video").map((f) => row(f, f.url && <video controls preload="metadata" src={f.url} className="aspect-video w-full rounded-lg bg-foreground" />))}</ul>)}

      <Dialog open={viewing !== null} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent
          showCloseButton={false}
          className="max-w-[min(92vw,72rem)] border-0 bg-foreground p-0 sm:max-w-[min(92vw,72rem)]"
          onKeyDown={(e) => {
            if (viewing === null) return;
            if (e.key === "ArrowRight") setViewing((viewing + 1) % stills.length);
            if (e.key === "ArrowLeft") setViewing((viewing - 1 + stills.length) % stills.length);
          }}
        >
          <DialogTitle className="sr-only">{viewing !== null ? stills[viewing]?.name : "Still"}</DialogTitle>
          <DialogDescription className="sr-only">Left and right arrows move between stills.</DialogDescription>
          {viewing !== null && stills[viewing]?.url && (
            <div className="relative flex max-h-[86svh] items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element -- see above */}
              <img src={stills[viewing].thumbUrl ?? stills[viewing].url!} alt={stills[viewing].name} className="max-h-[86svh] w-auto rounded-lg object-contain" />
              <span className="absolute top-3 left-3 flex gap-2">
                <FileShareButton file={stills[viewing]} tab="overview" side="bottom" variant="secondary" />
                <a
                  href={`${stills[viewing].url}&download=${encodeURIComponent(stills[viewing].name)}`}
                  aria-label={`Download ${stills[viewing].name}`}
                  className="flex size-9 items-center justify-center rounded-full bg-black/50 text-white outline-none hover:bg-black/70 focus-visible:ring-3 focus-visible:ring-white/50"
                >
                  <Download className="size-4" />
                </a>
                {canEdit && (
                  <button
                    type="button"
                    aria-label={`Archive ${stills[viewing].name}`}
                    onClick={() => {
                      const file = stills[viewing];
                      setViewing(null);
                      remove(file);
                    }}
                    className="flex size-9 items-center justify-center rounded-full bg-black/50 text-white outline-none hover:bg-black/70 focus-visible:ring-3 focus-visible:ring-white/50"
                  >
                    <Archive className="size-4" />
                  </button>
                )}
              </span>
              <button type="button" aria-label="Close" onClick={() => setViewing(null)} className="absolute top-3 right-3 flex size-9 items-center justify-center rounded-full bg-black/50 text-white outline-none hover:bg-black/70 focus-visible:ring-3 focus-visible:ring-white/50">
                <X className="size-4" />
              </button>
              {stills.length > 1 && (
                <>
                  <button type="button" aria-label="Previous" onClick={() => setViewing((viewing - 1 + stills.length) % stills.length)} className="absolute top-1/2 left-3 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white outline-none hover:bg-black/70">
                    <ChevronLeft />
                  </button>
                  <button type="button" aria-label="Next" onClick={() => setViewing((viewing + 1) % stills.length)} className="absolute top-1/2 right-3 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white outline-none hover:bg-black/70">
                    <ChevronRight />
                  </button>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** The project's final assets, under its description; hidden until a file is tagged final. */
export function ProjectFinalAssets({ files, canEdit, now }: { files: ProjectFile[]; canEdit: boolean; now: number }) {
  const { live, remove, retag } = useProjectFiles(files);
  const finals = live.filter(isFinal);
  if (finals.length === 0) return null;
  return (
    <section aria-labelledby="final-assets" className="flex flex-col gap-4">
      <h2 id="final-assets" className="text-lg leading-[1.4] font-bold text-foreground">
        Final assets · {finals.length}
      </h2>
      <FileGroups files={finals} canEdit={canEdit} now={now} remove={remove} retag={retag} />
    </section>
  );
}

// Tabs in Files & references: every tag but final, which has its own section.
const TABS = TAGS.filter((t) => t.value !== "final");

export function ProjectFiles({ projectId, files, canEdit, now }: { projectId: string; files: ProjectFile[]; canEdit: boolean; now: number }) {
  const [tab, setTab] = useState<Tab>("all");
  const [uploadTag, setUploadTag] = useState<FileTag | "auto">("auto");
  const { live: all, remove, retag, retagMany, refresh, restored } = useProjectFiles(files);

  const live = all.filter((f) => !isFinal(f));
  const inTab = tab === "all" ? live : live.filter((f) => f.tag === tab);
  // Selecting several files to tag at once; Shift picks every file between this one and the last.
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const anchor = useRef<string | null>(null);
  const shown = (["image", "document", "audio", "video"] as const).flatMap((k) => inTab.filter((f) => f.kind === k));
  const pick = (file: ProjectFile, range: boolean) => {
    // Read the last picked file now: the state update below runs later.
    const from = anchor.current ? shown.findIndex((f) => f.id === anchor.current) : -1;
    const to = shown.findIndex((f) => f.id === file.id);
    const span = range && from >= 0 && to >= 0 ? shown.slice(Math.min(from, to), Math.max(from, to) + 1).map((f) => f.id) : null;
    anchor.current = file.id;
    setPicked((current) => {
      const next = new Set(current);
      if (span) span.forEach((id) => next.add(id));
      else if (next.has(file.id)) next.delete(file.id);
      else next.add(file.id);
      return next;
    });
  };
  const stopSelecting = () => {
    setSelecting(false);
    setPicked(new Set());
    anchor.current = null;
  };
  const tagPicked = async (tag: FileTag) => {
    await retagMany(shown.filter((f) => picked.has(f.id)), tag);
    stopSelecting();
  };
  const counts = Object.fromEntries(TABS.map((t) => [t.value, live.filter((f) => f.tag === t.value).length]));

  return (
    <section aria-labelledby="files" className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <h2 id="files" className="text-lg leading-[1.4] font-bold text-foreground">
          Files &amp; references
        </h2>
        {live.length > 0 && (
          <SegmentedControl
            className="-mx-4 max-w-[calc(100%+2rem)] overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:max-w-full sm:px-0"
            label="Show files"
            value={tab}
            onChange={(v) => setTab(v as Tab)}
            segments={[{ value: "all", label: "All", count: live.length }, ...TABS.map((t) => ({ value: t.value, label: t.plural, count: counts[t.value] }))]}
          />
        )}
        {canEdit && inTab.length > 1 && (
          <Button variant="secondary" size="compact" className="w-fit" onClick={() => (selecting ? stopSelecting() : setSelecting(true))}>
            {selecting ? "Done" : "Select"}
          </Button>
        )}
      </div>
      {canEdit && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-small text-muted-foreground">
            <span id="upload-tag">Tag new files as</span>
            <Select value={uploadTag} onValueChange={(v) => setUploadTag(v as FileTag | "auto")}>
              <SelectTrigger aria-labelledby="upload-tag" className="h-8 w-auto rounded-full text-small">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">Automatic (by kind of file)</SelectItem>
                {TAGS.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Dropzone projectId={projectId} tag={uploadTag} onUploaded={refresh} />
        </div>
      )}
      {live.length === 0 && !canEdit && <p className="text-small text-muted-foreground">No files yet.</p>}
      {canEdit && <ArchiveButton projectId={projectId} onChanged={refresh} onRestored={restored} />}
      {live.length > 0 && inTab.length === 0 && <p className="text-small text-muted-foreground">Nothing tagged {TAGS.find((t) => t.value === tab)?.label.toLowerCase()} yet. Change a file&rsquo;s tag from the menu on it.</p>}

      <FileGroups files={inTab} canEdit={canEdit} now={now} remove={remove} retag={retag} picking={selecting ? { picked, pick } : null} />

      {selecting && (
        <div role="toolbar" aria-label="Tag selected files" className="fixed inset-x-0 bottom-28 z-40 mx-auto flex w-fit max-w-[calc(100%-2rem)] flex-wrap items-center gap-2 rounded-full border border-border bg-card p-2 pl-4 shadow-elevation-2 lg:bottom-6">
          <span aria-live="polite" className="text-small font-semibold text-foreground tabular-nums">
            {picked.size} selected
          </span>
          <Button variant="ghost" size="compact" onClick={() => setPicked(new Set(shown.map((f) => f.id)))}>
            Select all
          </Button>
          <Button size="compact" disabled={!picked.size} onClick={() => void tagPicked("final")}>
            Set as final
          </Button>
          <Select value="" onValueChange={(v) => void tagPicked(v as FileTag)} disabled={!picked.size}>
            <SelectTrigger aria-label="Tag selected as" className="h-8 w-auto rounded-full text-small">
              <SelectValue placeholder="Tag as…" />
            </SelectTrigger>
            <SelectContent>
              {TAGS.filter((t) => t.value !== "final").map((t) => (
                <SelectItem key={t.value} value={t.value}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="ghost" size="icon-sm" aria-label="Stop selecting" onClick={stopSelecting}>
            <X />
          </Button>
        </div>
      )}
    </section>
  );
}

type Archived = { id: string; name: string; path: string; thumb_path: string | null; kind: FileKind; size: number; deleted_at: string };

// The archive (Ika, 2026-10-19): files archived from this project, to restore or delete for good.
// Deleting for good removes the stored file first, then its record.
function ArchiveButton({ projectId, onChanged, onRestored }: { projectId: string; onChanged: () => void; onRestored: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Archived[] | null>(null);
  const [loadedAt, setLoadedAt] = useState(0);

  const load = async () => {
    const { data, error } = await createClient()
      .from("project_files")
      .select("id, name, path, thumb_path, kind, size, deleted_at")
      .eq("project_id", projectId)
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false });
    setLoadedAt(Date.now());
    setItems(error ? [] : (data as Archived[]));
  };

  const restore = async (file: Archived) => {
    const { error } = await createClient().rpc("restore_project_file", { file_id: file.id });
    if (error) return void toast.error(`Couldn't restore ${file.name}: ${error.message}`);
    setItems((list) => (list ?? []).filter((f) => f.id !== file.id));
    onRestored(file.id);
    toast.success(`${file.name} is back`);
    onChanged();
  };

  const purge = async (file: Archived) => {
    const supabase = createClient();
    const { error: storageError } = await supabase.storage.from("project-files").remove([file.path, ...(file.thumb_path ? [file.thumb_path] : [])]);
    if (storageError) {
      toast.error(`Couldn't delete ${file.name}: ${storageError.message}`);
      throw storageError;
    }
    const { error } = await supabase.rpc("purge_project_file", { file_id: file.id });
    if (error) {
      toast.error(`Couldn't delete ${file.name}: ${error.message}`);
      throw error;
    }
  };

  return (
    <>
      <Button
        variant="ghost"
        size="compact"
        className="w-fit text-muted-foreground"
        onClick={() => {
          setOpen(true);
          void load();
        }}
      >
        <Archive aria-hidden /> Archive
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] max-w-130 flex-col gap-4 overflow-y-auto rounded-2xl p-6 sm:max-w-130">
          <DialogTitle className="text-subtitle font-bold">Archive</DialogTitle>
          <DialogDescription className="-mt-2 text-small text-muted-foreground">
            Archived files are hidden from the project. Restore one to bring it back, or delete it for good.
          </DialogDescription>
          {items === null ? (
            <p className="text-small text-muted-foreground">Loading…</p>
          ) : items.length === 0 ? (
            <p className="text-small text-muted-foreground">Nothing in the archive.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {items.map((file) => (
                <li key={file.id} className="flex flex-col gap-2 rounded-xl border border-border p-3">
                  <div className="flex items-center gap-3">
                    <PageIcon name={file.name} kind={file.kind} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-foreground">{file.name}</span>
                      <span className="block text-caption text-muted-foreground">{size(file.size)} · archived {timeAgo(file.deleted_at, loadedAt).toLowerCase()}</span>
                    </span>
                    <Button variant="ghost" size="icon-sm" aria-label={`Restore ${file.name}`} onClick={() => restore(file)}>
                      <ArchiveRestore />
                    </Button>
                    <DeleteButton
                      label={`Delete ${file.name} for good`}
                      question="Delete for good?"
                      onDelete={() => purge(file)}
                      onDeleted={() => setItems((list) => (list ?? []).filter((f) => f.id !== file.id))}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
