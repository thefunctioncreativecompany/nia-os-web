"use client";

import { useState } from "react";
import Image from "next/image";
import NextLink from "next/link";
import { ArrowUpRight, ChevronLeft, ChevronRight, Download, FileText, Music, Play, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { embedUrl, type Video } from "@/lib/explore";
import { RichText } from "@/lib/rich-text";
import { servedSized } from "@/lib/served-sized";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { BackLink } from "@/components/nia/back-link";
import { ViewAll } from "@/components/nia/view-all";
import { CastCrewRow } from "@/components/nia/cast-crew-row";
import { VideoThumbnail } from "@/components/explore/video-thumbnail";
import type { GalleryFile } from "@/features/gallery/types";
import { videoFromUrl } from "./links";
import { ReviewBar } from "./review-list";
import { madeOnNiaHref, PREVIEW, type Link, type NiaProject } from "./types";

// A Made on Nia project on Explore (Ika, 2026-12-14), in the same format as Explore's titles: the
// cover, title and description on the left and Details on the right, then Cast & Crew (names and
// roles, initials, never photos), then the final assets as on the project (stills in an even 3:4
// grid with a viewer, video, other files), then References, Press features and Videos. Credited
// to the team. Sections with nothing in them don't show.

const sizeText = (bytes: number) => (bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`);
const downloadHref = (file: GalleryFile) => `${file.url}&download=${encodeURIComponent(file.name)}`;
const round = "flex size-9 items-center justify-center rounded-full bg-black/50 text-white outline-none hover:bg-black/70 focus-visible:ring-3 focus-visible:ring-white/50";
const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

/** `reviewer`: a Nia reviewer, who decides on the page (the review bar). */
export function MadeOnNiaView({ project: p, reviewer = false }: { project: NiaProject; reviewer?: boolean }) {
  const row = (label: string, value: string) => (
    <div key={label} className="flex items-start gap-4 sm:gap-6">
      <dt className="w-24 shrink-0 pt-1.5 text-sm leading-[1.4] font-bold text-foreground sm:w-28">{label}</dt>
      <dd className="min-w-0 flex-1 pt-1.5 text-sm font-medium whitespace-pre-line text-muted-foreground">{value}</dd>
    </div>
  );

  return (
    <div className="flex flex-1 flex-col gap-12 px-4 pt-10 pb-15 md:px-page">
      <BackLink href="/explore" className="w-fit rounded-sm text-sm leading-[1.4] font-bold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
        ← Back to Explore
      </BackLink>

      {reviewer && p.status ? (
        <ReviewBar projectId={p.id} title={p.title} status={p.status} />
      ) : p.status !== "approved" && (
        <p className="-mt-6 rounded-xl border border-nia-blue/50 bg-nia-blue/10 px-4 py-3 text-sm text-foreground">
          {p.status === null
            ? "Preview: this is how it would look on Explore. Only you can see it."
            : p.status === "waiting"
              ? "In review: only the project's owner and Nia can see this page until it's approved."
              : "Not added this time: only the project's owner and Nia can see this page."}
        </p>
      )}

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] xl:gap-16">
        <div className="flex min-w-0 flex-col gap-6">
          <div className="relative aspect-[19/10] w-full overflow-hidden rounded-3xl bg-muted">
            {p.cover && <Image src={p.cover} unoptimized={servedSized(p.cover)} alt="" fill preload sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />}
          </div>
          <div className="flex flex-col gap-3">
            <h1 className="text-h2 font-semibold tracking-tight text-foreground">{p.title}</h1>
            <p className="-mt-2 text-small text-muted-foreground">By {p.team}</p>
            {p.description && <RichText value={p.description} className="text-sm leading-relaxed text-foreground/80" />}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-8">
          <section aria-labelledby="details" className="flex flex-col gap-4">
            <h2 id="details" className="text-subtitle font-semibold text-foreground">
              Details
            </h2>
            <dl className="flex flex-col gap-3">{p.details.map(([label, value]) => row(label, value))}</dl>
          </section>
        </div>
      </div>

      <CastCrewRow people={p.crew.map((c, i) => ({ key: `${i}-${c.name}`, name: c.name, role: c.role, href: "" }))} />

      {p.finals.length > 0 && <FinalAssets files={p.finals} total={p.totals.finals} limit={PREVIEW} viewAllHref={`${madeOnNiaHref(p.id)}/final-assets`} />}

      {p.references.length + p.totals.stills > 0 && <References project={p} limit={PREVIEW} viewAllHref={`${madeOnNiaHref(p.id)}/references`} />}

      {p.press.length > 0 && <Press links={p.press} />}

      {p.videos.length > 0 && <Videos links={p.videos} title={p.title} />}
    </div>
  );
}


function SectionHead({ id, title, viewAllHref }: { id: string; title: string; viewAllHref?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 id={id} className="text-subtitle font-semibold text-foreground">
        {title}
      </h2>
      {viewAllHref && <ViewAll href={viewAllHref} />}
    </div>
  );
}

/** Final assets: stills in an even 3:4 grid like a project's Final assets tab (with a viewer), then video, then other files. With
 * `limit`, only that many in all (stills first), and View all opens the full gallery. */
export function FinalAssets({ files, total = files.length, limit, viewAllHref, heading = true }: { files: GalleryFile[]; total?: number; limit?: number; viewAllHref?: string; heading?: boolean }) {
  const allStills = files.filter((f) => f.kind === "image");
  const allVideos = files.filter((f) => f.kind === "video");
  const allOthers = files.filter((f) => f.kind === "document" || f.kind === "audio");
  const room = limit ?? Infinity;
  const stills = allStills.slice(0, room);
  const videos = allVideos.slice(0, Math.max(0, room - stills.length));
  const others = allOthers.slice(0, Math.max(0, room - stills.length - videos.length));
  const more = stills.length + videos.length + others.length < total;
  const [viewing, setViewing] = useState<number | null>(null);
  const step = (by: number) => setViewing((i) => (i === null ? i : (i + by + stills.length) % stills.length));
  const still = viewing !== null ? stills[viewing] : null;

  return (
    <section aria-labelledby="final-assets" className="flex flex-col gap-4">
      {heading && <SectionHead id="final-assets" title="Final assets" viewAllHref={more ? viewAllHref : undefined} />}
      {stills.length > 0 && (
        <ul aria-label="Final assets" className="grid grid-cols-2 gap-1 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {stills.map((file, i) => (
            <li key={file.id} className="group relative">
              <button type="button" aria-label={`Open ${file.name}`} onClick={() => setViewing(i)} className="relative block aspect-[3/4] w-full overflow-hidden rounded-sm bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                <Image src={file.thumbUrl ?? file.url} alt={file.name} fill sizes="(min-width: 1280px) 17vw, (min-width: 1024px) 20vw, (min-width: 640px) 25vw, 50vw" priority={i < 4} className="object-cover transition-transform duration-base ease-out group-hover:scale-[1.02]" />
              </button>
              <a href={downloadHref(file)} aria-label={`Download ${file.name}`} className={`${round} absolute top-1.5 right-1.5 opacity-0 transition-opacity duration-fast group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:hidden`}>
                <Download className="size-4" />
              </a>
            </li>
          ))}
        </ul>
      )}
      {videos.length > 0 && (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {videos.map((file) => (
            <li key={file.id} className="flex flex-col gap-2">
              <video controls playsInline preload="metadata" src={file.url} className="aspect-video w-full rounded-lg bg-foreground" />
              <FileLine file={file} />
            </li>
          ))}
        </ul>
      )}
      {others.length > 0 && (
        <ul className="flex flex-col gap-2">
          {others.map((file) => (
            <li key={file.id} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3">
              <FileLine file={file} icon />
              {file.kind === "audio" && <audio controls preload="none" src={file.url} className="h-9 w-full" />}
            </li>
          ))}
        </ul>
      )}

      <Viewer stills={stills} viewing={viewing} still={still} step={step} close={() => setViewing(null)} />
    </section>
  );
}

// The full picture, one at a time: arrows (and the arrow keys) move between them.
function Viewer({ stills, still, step, close, download = true }: { stills: GalleryFile[]; viewing: number | null; still: GalleryFile | null; step: (by: number) => void; close: () => void; download?: boolean }) {
  return (
    <Dialog open={still !== null} onOpenChange={(o) => !o && close()}>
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
            {/* eslint-disable-next-line @next/next/no-img-element -- a private file's link that lasts an hour */}
            <img src={still.thumbUrl ?? still.url} alt={still.name} className="max-h-[86svh] w-auto rounded-lg object-contain" />
            {download && (
              <a href={downloadHref(still)} aria-label={`Download ${still.name}`} className={`${round} absolute top-3 left-3`}>
                <Download className="size-4" />
              </a>
            )}
            <button type="button" aria-label="Close" onClick={close} className={`${round} absolute top-3 right-3`}>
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
  );
}

function FileLine({ file, icon = false }: { file: GalleryFile; icon?: boolean }) {
  const Icon = file.kind === "audio" ? Music : FileText;
  return (
    <div className="flex items-center gap-3">
      {icon && <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" />}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-semibold text-foreground">{file.name}</span>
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

// The project's Explore titles, then its reference pictures, in the same even 3:4 grid as the
// final assets: a title opens its Explore page, a picture opens in the viewer. With `limit`, only
// that many, and View all opens the full gallery.
export function References({ project: p, limit, viewAllHref, heading = true }: { project: NiaProject; limit?: number; viewAllHref?: string; heading?: boolean }) {
  const room = limit ?? Infinity;
  const titles = p.references.slice(0, room);
  const stills = p.stills.slice(0, Math.max(0, room - titles.length));
  const more = titles.length + stills.length < p.references.length + p.totals.stills;
  const [viewing, setViewing] = useState<number | null>(null);
  const step = (by: number) => setViewing((i) => (i === null ? i : (i + by + stills.length) % stills.length));
  const still = viewing !== null ? stills[viewing] : null;
  return (
    <section aria-labelledby="references" className="flex flex-col gap-4">
      {heading && <SectionHead id="references" title="References" viewAllHref={more ? viewAllHref : undefined} />}
      {/* As small as a project's references (Ika, 2026-12-15), in an even grid. */}
      <ul aria-label="References" className="grid grid-cols-3 gap-1 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-8">
        {titles.map((item) => (
          <li key={item.slug} className="group relative">
            <NextLink href={item.href()} className="relative block aspect-[3/4] w-full overflow-hidden rounded-sm bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              {item.image && <Image src={item.image} unoptimized={servedSized(item.image)} alt="" fill sizes="(min-width: 1280px) 13vw, (min-width: 768px) 17vw, (min-width: 640px) 25vw, 33vw" className="object-cover transition-transform duration-base ease-out group-hover:scale-[1.02]" />}
              <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/70 to-transparent px-2 pt-6 pb-2 text-left">
                <span className="line-clamp-2 text-caption font-bold text-white">{item.title}</span>
                {item.credit && <span className="block truncate text-micro text-white/75">{item.credit}</span>}
              </span>
            </NextLink>
          </li>
        ))}
        {stills.map((file, i) => (
          <li key={file.id} className="group relative">
            <button type="button" aria-label={`Open ${file.name}`} onClick={() => setViewing(i)} className="relative block aspect-[3/4] w-full overflow-hidden rounded-sm bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              <Image src={file.thumbUrl ?? file.url} alt={file.name} fill sizes="(min-width: 1280px) 13vw, (min-width: 768px) 17vw, (min-width: 640px) 25vw, 33vw" className="object-cover transition-transform duration-base ease-out group-hover:scale-[1.02]" />
            </button>
          </li>
        ))}
      </ul>
      <Viewer stills={stills} viewing={viewing} still={still} step={step} close={() => setViewing(null)} download={false} />
    </section>
  );
}

function Press({ links }: { links: Link[] }) {
  return (
    <section aria-labelledby="press" className="flex flex-col gap-4">
      <h2 id="press" className="text-subtitle font-semibold text-foreground">
        Press features <span className="text-micro font-normal text-muted-foreground">{links.length}</span>
      </h2>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {links.map((l) => (
          <li key={l.url}>
            <a
              href={l.url}
              target="_blank"
              rel="noreferrer"
              className="group flex h-full items-start justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 outline-none transition-colors duration-fast hover:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="line-clamp-2 text-sm font-bold text-foreground">{l.title || host(l.url)}</span>
                <span className="truncate text-caption text-muted-foreground">{host(l.url)}</span>
              </span>
              <ArrowUpRight aria-hidden className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

// YouTube and Vimeo links play in their card when pressed (the player loads only then); other
// addresses open in a new tab.
function Videos({ links, title }: { links: Link[]; title: string }) {
  const [playing, setPlaying] = useState<string | null>(null);
  return (
    <section aria-labelledby="videos" className="flex flex-col gap-4">
      <h2 id="videos" className="text-subtitle font-semibold text-foreground">
        Videos <span className="text-micro font-normal text-muted-foreground">{links.length}</span>
      </h2>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {links.map((l) => {
          const video: Video | null = videoFromUrl(l.url);
          const name = l.title || (video ? (video.provider === "youtube" ? "YouTube" : "Vimeo") : host(l.url));
          return (
            <li key={l.url} className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
              <span className="relative block aspect-video bg-foreground">
                {video && playing === l.url ? (
                  <iframe
                    src={embedUrl(video)}
                    title={`${title}: ${name}`}
                    allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                    className="absolute inset-0 size-full"
                  />
                ) : video ? (
                  <button type="button" onClick={() => setPlaying(l.url)} aria-label={`Play ${name}`} className="group absolute inset-0 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset">
                    <VideoThumbnail video={video} sizes="(min-width: 1024px) 22vw, (min-width: 640px) 45vw, 100vw" />
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="flex size-10 items-center justify-center rounded-full bg-card/90 text-foreground shadow-card-hover transition-transform duration-fast ease-out group-hover:scale-105 motion-reduce:scale-100!">
                        <Play aria-hidden className="ml-0.5 size-4 fill-current" />
                      </span>
                    </span>
                  </button>
                ) : (
                  <a href={l.url} target="_blank" rel="noreferrer" aria-label={`Open ${name}`} className="absolute inset-0 flex items-center justify-center text-white/80 outline-none hover:text-white focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset">
                    <ArrowUpRight aria-hidden className="size-6" />
                  </a>
                )}
              </span>
              <span className={cn("flex min-w-0 flex-col px-4 py-3")}>
                <span className="truncate text-sm font-bold text-foreground">{name}</span>
                <span className="truncate text-caption text-muted-foreground">{host(l.url)}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
