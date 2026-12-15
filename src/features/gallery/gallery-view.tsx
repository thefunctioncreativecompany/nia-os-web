"use client";

import { useState } from "react";
import Image from "next/image";
import { Check, ChevronLeft, ChevronRight, Download, FileText, Music, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { ZipDownloadButton } from "./download-button";
import type { Gallery, GalleryFile } from "./types";

// A gallery link's page (app/gallery/[token]): the project's final assets laid out as on the
// project (stills in an even 3:4 grid, then video, then other files), each to open or download,
// and Download all for the whole collection as one zip. Picking some (the circle on each) turns it
// into Download selected (Ika, 2026-12-14); once something is picked, a click on a still picks it.

export const sizeText = (bytes: number) => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`);
const downloadHref = (file: GalleryFile) => `${file.url}&download=${encodeURIComponent(file.name)}`;
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const round = "flex size-9 items-center justify-center rounded-full bg-black/50 text-white outline-none hover:bg-black/70 focus-visible:ring-3 focus-visible:ring-white/50";

export function GalleryView({ gallery }: { gallery: Gallery }) {
  const { title, ownerName, files } = gallery;
  const sections = byFolder(files);
  // In the order they're shown, so the viewer steps through them as laid out.
  const ordered = sections.flatMap((sec) => sec.files);
  const stills = ordered.filter((f) => f.kind === "image");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const toggle = (file: GalleryFile) =>
    setPicked((was) => {
      const next = new Set(was);
      if (next.has(file.id)) next.delete(file.id);
      else next.add(file.id);
      return next;
    });
  const pick: Picking = { picked, toggle };
  const open = (file: GalleryFile) => (picked.size ? toggle(file) : setViewing(stills.indexOf(file)));
  const videos = files.filter((f) => f.kind === "video");
  const others = files.filter((f) => f.kind === "document" || f.kind === "audio");
  const total = files.reduce((n, f) => n + f.size, 0);
  const [viewing, setViewing] = useState<number | null>(null);
  // What Download takes: the picked files in the order shown, or everything.
  const chosen = picked.size ? ordered.filter((f) => picked.has(f.id)) : files;

  const summary = [
    stills.length > 0 && count(stills.length, "still", "stills"),
    videos.length > 0 && count(videos.length, "video", "videos"),
    others.length > 0 && count(others.length, "file", "files"),
    total > 0 && sizeText(total),
  ].filter(Boolean);

  const step = (by: number) => setViewing((i) => (i === null ? i : (i + by + stills.length) % stills.length));
  const still = viewing !== null ? stills[viewing] : null;

  return (
    <article className="flex flex-col gap-9" onKeyDown={(e) => e.key === "Escape" && picked.size > 0 && setPicked(new Set())}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <p className="text-small font-medium text-muted-foreground">{ownerName ? `Final assets · Shared by ${ownerName}` : "Final assets"}</p>
          <h1 className="text-h2 font-semibold tracking-tight text-foreground">{title}</h1>
          {summary.length > 0 && <p className="text-small text-muted-foreground">{summary.join(" · ")}</p>}
        </div>
        {files.length > 0 && (
          <div className="flex items-center gap-2">
            {picked.size > 0 && (
              <Button type="button" variant="ghost" onClick={() => setPicked(new Set())}>
                Clear
              </Button>
            )}
            <ZipDownloadButton title={title} files={chosen} selected={picked.size} onDone={() => setPicked(new Set())} />
          </div>
        )}
      </div>

      {files.length === 0 && <p className="py-15 text-center text-lead text-muted-foreground">Nothing here yet.</p>}

      {sections.some((sec) => sec.name) ? (
        // The owner's folders as sections, in their order; files in no folder last.
        sections.map((sec, n) => (
          <section key={sec.id ?? "more"} aria-labelledby={`folder-${n}`} className="flex flex-col gap-4">
            <h2 id={`folder-${n}`} className="text-subtitle font-semibold text-foreground">
              {sec.name ?? "More"}
            </h2>
            <Kinds files={sec.files} first={n === 0} open={open} pick={pick} nested />
          </section>
        ))
      ) : (
        <Kinds files={ordered} first open={open} pick={pick} />
      )}

      <Dialog open={still !== null} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent
          showCloseButton={false}
          className="max-w-[min(92vw,72rem)] border-0 bg-foreground p-0 sm:max-w-[min(92vw,72rem)]"
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") step(1);
            if (e.key === "ArrowLeft") step(-1);
          }}
        >
          <DialogTitle className="sr-only">{still?.name ?? "Still"}</DialogTitle>
          <DialogDescription className="sr-only">Left and right arrows move between stills.</DialogDescription>
          {still && (
            <div className="relative flex max-h-[86svh] items-center justify-center">
              {/* The 1,600px copy, not the 2-6 MB original: Download gives the original. */}
              {/* eslint-disable-next-line @next/next/no-img-element -- full size in the viewer, its shape unknown ahead */}
              <img src={still.thumbUrl ?? still.url} alt={still.name} className="max-h-[86svh] w-auto rounded-lg object-contain" />
              <a href={downloadHref(still)} aria-label={`Download ${still.name}`} className={`${round} absolute top-3 left-3`}>
                <Download className="size-4" />
              </a>
              <button type="button" aria-label="Close" onClick={() => setViewing(null)} className={`${round} absolute top-3 right-3`}>
                <X className="size-4" />
              </button>
              {stills.length > 1 && (
                <>
                  <button type="button" aria-label="Previous" onClick={() => step(-1)} className={`${round} absolute top-1/2 left-3 size-10 -translate-y-1/2`}>
                    <ChevronLeft />
                  </button>
                  <button type="button" aria-label="Next" onClick={() => step(1)} className={`${round} absolute top-1/2 right-3 size-10 -translate-y-1/2`}>
                    <ChevronRight />
                  </button>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </article>
  );
}

/** Which files are picked for Download selected, and picking one. */
type Picking = { picked: Set<string>; toggle: (file: GalleryFile) => void };

/** The round tick that picks a file for Download selected. */
function PickCircle({ file, pick, className }: { file: GalleryFile; pick: Picking; className?: string }) {
  const on = pick.picked.has(file.id);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`${on ? "Deselect" : "Select"} ${file.name}`}
      onClick={() => pick.toggle(file)}
      className={cn("flex size-6 shrink-0 items-center justify-center rounded-full border-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50", on ? "border-nia-blue bg-nia-blue text-nia-blue-foreground" : "border-white bg-black/25", className)}
    >
      {on && <Check aria-hidden className="size-3.5" />}
    </button>
  );
}

function FileLine({ file, pick, icon = false }: { file: GalleryFile; pick: Picking; icon?: boolean }) {
  const Icon = file.kind === "audio" ? Music : FileText;
  return (
    <div className="flex items-center gap-3">
      <PickCircle file={file} pick={pick} className={cn(!pick.picked.has(file.id) && "border-border bg-transparent")} />
      {icon && <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" />}
      <span className="flex min-w-0 flex-1 flex-col">
        <a href={file.url} target="_blank" rel="noreferrer" className="truncate text-sm font-semibold text-foreground hover:underline">
          {file.name}
        </a>
        <span className="text-caption text-muted-foreground">{sizeText(file.size)}</span>
      </span>
      <Button asChild variant="ghost" size="icon-sm" aria-label={`Download ${file.name}`}>
        <a href={downloadHref(file)}>
          <Download />
        </a>
      </Button>
    </div>
  );
}

type Section = { id: string | null; name: string | null; files: GalleryFile[] };

/** The owner's folders in their order (Ika, 2026-12-14), then the files in none. */
function byFolder(files: GalleryFile[]): Section[] {
  const map = new Map<string | null, Section & { position: number }>();
  for (const f of files) {
    const key = f.folder?.id ?? null;
    if (!map.has(key)) map.set(key, { id: key, name: f.folder?.name ?? null, position: f.folder ? (f.folder.position ?? Number.MAX_SAFE_INTEGER - 1) : Number.MAX_SAFE_INTEGER, files: [] });
    map.get(key)!.files.push(f);
  }
  return [...map.values()].toSorted((a, b) => a.position - b.position || (a.name ?? "").localeCompare(b.name ?? "")).map(({ id, name, files }) => ({ id, name, files }));
}

/** Stills in an even grid, then video, then other files. */
function Kinds({ files, first, open, pick, nested = false }: { files: GalleryFile[]; first: boolean; open: (file: GalleryFile) => void; pick: Picking; nested?: boolean }) {
  const choosing = pick.picked.size > 0;
  const images = files.filter((f) => f.kind === "image");
  const videos = files.filter((f) => f.kind === "video");
  const others = files.filter((f) => f.kind === "document" || f.kind === "audio");
  // Inside a folder the kinds are subheadings.
  const heading = (text: string) => (nested ? <h3 className="text-small font-bold text-muted-foreground">{text}</h3> : <h2 className="text-subtitle font-semibold text-foreground">{text}</h2>);
  return (
    <>
      {images.length > 0 && (
        <section aria-label="Stills">
          <ul className="grid grid-cols-2 gap-1 sm:grid-cols-4">
            {images.map((file, i) => (
              <li key={file.id} className="group relative">
                <button type="button" aria-label={choosing ? `${pick.picked.has(file.id) ? "Deselect" : "Select"} ${file.name}` : `Open ${file.name}`} onClick={() => open(file)} className={cn("relative block aspect-[3/4] w-full overflow-hidden rounded-sm bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50", pick.picked.has(file.id) && "ring-3 ring-nia-blue ring-inset")}>
                  {/* Resized to the tile by Vercel (next.config.ts), the first row straight away. */}
                  <Image src={file.thumbUrl ?? file.url} alt={file.name} fill sizes="(min-width: 640px) 25vw, 50vw" priority={first && i < 4} className="object-cover transition-transform duration-base ease-out group-hover:scale-[1.02]" />
                </button>
                {/* Picking: shown on hover, always once something's picked, and on touch screens. */}
                <PickCircle file={file} pick={pick} className={cn("absolute top-1.5 left-1.5 transition-opacity duration-fast", choosing ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100")} />
                <a href={downloadHref(file)} aria-label={`Download ${file.name}`} className={`${round} absolute top-1.5 right-1.5 opacity-0 transition-opacity duration-fast group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:hidden`}>
                  <Download className="size-4" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {videos.length > 0 && (
        <section aria-label="Video" className="flex flex-col gap-3">
          {heading("Video")}
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {videos.map((file) => (
              <li key={file.id} className="flex flex-col gap-2">
                <video controls playsInline preload="metadata" src={file.url} className="aspect-video w-full rounded-lg bg-foreground" />
                <FileLine file={file} pick={pick} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {others.length > 0 && (
        <section aria-label="Files" className="flex flex-col gap-3">
          {heading("Files")}
          <ul className="flex flex-col gap-2">
            {others.map((file) => (
              <li key={file.id} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3">
                <FileLine file={file} pick={pick} icon />
                {file.kind === "audio" && <audio controls preload="none" src={file.url} className="h-9 w-full" />}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
