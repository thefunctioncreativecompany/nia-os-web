"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AnimatePresence, m } from "framer-motion";
import type { Transition } from "framer-motion";
import { AlertCircle, Check, Pause, Play, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DURATION, EASE_OUT } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { motionTokens } from "@/components/arc/motion-tokens";

// One file on its way into a project, after beUI's Attachment Upload rows (beui.dev blocks, MIT;
// supplied by Ika, 2026-11-29), built on Nia's shadcn parts: a soft grey sleeve around a white row,
// the upload's real progress filling the row in Nia Blue, a tick when it's in, and when it fails the
// reason in red with Try again and Remove. A picture shows a thumbnail (a larger one on hover, the
// full picture in a dialog on click); a voice memo can be played back before it goes.

export type AttachmentStatus = "uploading" | "done" | "failed";

const ease = [...EASE_OUT] as [number, number, number, number];
const ITEM: Transition = { duration: DURATION.base, ease };

// A fixed waveform: it shows where playback is, it doesn't pretend to read the sound.
const BARS = [18, 31, 24, 39, 30, 43, 27, 18, 9, 29, 38, 24, 34, 18, 26, 37, 21, 14, 7, 11, 22, 35, 18, 26, 41, 29, 17, 33];

const clock = (seconds: number) => {
  const s = Math.max(0, Math.round(seconds || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export function AttachmentRow({
  name,
  meta,
  icon,
  status,
  progress,
  error,
  pictureUrl,
  audioUrl,
  arrival = 0,
  reduce,
  onRetry,
  onRemove,
}: {
  name: string;
  /** Under the name: the size, or the percentage while it goes up. */
  meta: ReactNode;
  /** The file's icon, for anything that isn't a picture. */
  icon: ReactNode;
  status: AttachmentStatus;
  /** 0 to 1. */
  progress: number;
  error?: string;
  /** A picture's local copy, for the thumbnail and preview. */
  pictureUrl?: string;
  /** A voice memo's local copy, to play it back. */
  audioUrl?: string;
  /** Its place in the batch, so rows arrive one after another. */
  arrival?: number;
  reduce: boolean;
  onRetry?: () => void;
  onRemove?: () => void;
}) {
  const failed = status === "failed";
  const delay = Math.min(arrival, 5) * 0.055;

  return (
    <m.li
      layout={!reduce}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -16, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: -4 }}
      transition={reduce ? ITEM : { ...motionTokens.spring.smooth, delay, opacity: { duration: DURATION.fast, ease, delay } }}
      className="flex min-h-14 items-center gap-1 rounded-2xl bg-muted/70 p-1"
    >
      <div className="relative isolate flex min-w-0 flex-1 items-center gap-3 self-stretch overflow-hidden rounded-xl bg-background px-2 py-1">
        {failed && <span aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-destructive/8" />}
        {pictureUrl ? <Thumbnail name={name} src={pictureUrl} reduce={reduce} /> : <span aria-hidden className="flex shrink-0 items-center justify-center">{icon}</span>}

        {audioUrl && !failed ? (
          <Voice name={name} src={audioUrl} reduce={reduce} />
        ) : (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-foreground">{name}</span>
            <span className={cn("block truncate text-caption", failed ? "text-destructive" : "text-muted-foreground")}>{failed ? (error ?? "Upload failed") : meta}</span>
          </span>
        )}

        {/* The upload's real progress, filling the row from the left. */}
        <AnimatePresence>
          {status !== "failed" && (
            <m.span
              key="progress"
              role="progressbar"
              aria-label={`Uploading ${name}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
              className="pointer-events-none absolute inset-0 -z-10 origin-left bg-nia-blue/10"
              initial={{ scaleX: 0, opacity: 1 }}
              animate={{ scaleX: status === "done" ? 1 : progress, opacity: status === "done" ? 0 : 1 }}
              exit={{ opacity: 0 }}
              transition={{ scaleX: { duration: reduce ? 0 : DURATION.base, ease }, opacity: { duration: DURATION.slow, ease, delay: status === "done" ? 0.3 : 0 } }}
            />
          )}
        </AnimatePresence>
      </div>

      <RowAction name={name} status={status} reduce={reduce} onRetry={onRetry} onRemove={onRemove} />
    </m.li>
  );
}

function RowAction({ name, status, reduce, onRetry, onRemove }: { name: string; status: AttachmentStatus; reduce: boolean; onRetry?: () => void; onRemove?: () => void }) {
  // The action's room is kept from the start, so nothing moves when it arrives.
  if (status === "uploading") return <span aria-hidden className="size-9 shrink-0" />;
  if (status === "done") {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <m.span
            role="status"
            aria-label={`${name} uploaded`}
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.75 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={ITEM}
            className="grid size-9 shrink-0 place-items-center rounded-full text-nia-success"
          >
            <Check aria-hidden className="size-4" />
          </m.span>
        </TooltipTrigger>
        <TooltipContent>Uploaded</TooltipContent>
      </Tooltip>
    );
  }
  return (
    <span className="flex shrink-0 items-center">
      {onRetry ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon-lg" aria-label={`Try ${name} again`} onClick={onRetry} className="text-destructive hover:bg-destructive/10 hover:text-destructive">
              <RotateCcw aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Try again</TooltipContent>
        </Tooltip>
      ) : (
        <span role="status" aria-label={`${name} didn't upload`} className="grid size-9 place-items-center text-destructive">
          <AlertCircle aria-hidden className="size-4" />
        </span>
      )}
      {onRemove && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon-lg" aria-label={`Remove ${name}`} onClick={onRemove}>
              <X aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Remove</TooltipContent>
        </Tooltip>
      )}
    </span>
  );
}

/** A picture's thumbnail: larger on hover, the whole picture in a dialog on click. */
function Thumbnail({ name, src, reduce }: { name: string; src: string; reduce: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <m.button
            type="button"
            aria-label={`Preview ${name}`}
            onClick={() => setOpen(true)}
            whileTap={reduce ? undefined : { scale: 0.94 }}
            transition={motionTokens.spring.snappy}
            className="relative size-9 shrink-0 overflow-hidden rounded-lg bg-muted ring-1 ring-border/70 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a local copy of the picked file */}
            <img src={src} alt="" className="size-full object-cover" />
          </m.button>
        </TooltipTrigger>
        <TooltipContent className="rounded-2xl p-1">
          <span className="block w-32">
            {/* eslint-disable-next-line @next/next/no-img-element -- a local copy of the picked file */}
            <img src={src} alt="" className="h-20 w-full rounded-xl object-cover" />
            <span className="block px-1 pt-1 pb-0.5 text-center text-micro font-medium">Click to preview</span>
          </span>
        </TooltipContent>
      </Tooltip>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-auto max-w-[90vw] border-0 bg-transparent p-0 shadow-none sm:max-w-[90vw]">
          <DialogTitle className="sr-only">{name}</DialogTitle>
          <DialogDescription className="sr-only">A preview of the picture you&rsquo;re uploading.</DialogDescription>
          {/* eslint-disable-next-line @next/next/no-img-element -- a local copy of the picked file */}
          <img src={src} alt={name} className="max-h-[86svh] max-w-[90vw] rounded-2xl object-contain shadow-elevation-2" />
        </DialogContent>
      </Dialog>
    </>
  );
}

/** A voice memo: its time, a waveform that fills as it plays, and play or pause. */
function Voice({ name, src, reduce }: { name: string; src: string; reduce: boolean }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  useEffect(() => () => audio.current?.pause(), []);
  const share = length > 0 ? time / length : 0;

  return (
    <>
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onLoadedMetadata={(e) => setLength(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      <span className="w-9 shrink-0 text-caption text-muted-foreground tabular-nums">{clock(time)}</span>
      <span aria-hidden className="flex h-11 min-w-0 flex-1 items-center gap-0.75 overflow-hidden">
        {BARS.map((height, index) => (
          <span
            key={index}
            className={cn("w-0.75 shrink-0 rounded-full transition-colors duration-fast", index / BARS.length <= share && share > 0 ? "bg-nia-blue" : "bg-muted-foreground/35")}
            style={{ height }}
          />
        ))}
      </span>
      <span className="w-9 shrink-0 text-right text-caption text-muted-foreground tabular-nums">{clock(length)}</span>
      <m.button
        type="button"
        aria-label={`${playing ? "Pause" : "Play"} ${name}`}
        onClick={() => {
          const node = audio.current;
          if (!node) return;
          if (node.paused) void node.play().catch(() => {});
          else node.pause();
        }}
        whileTap={reduce ? undefined : { scale: 0.94 }}
        transition={motionTokens.spring.snappy}
        className="grid size-9 shrink-0 place-items-center rounded-full bg-nia-blue text-nia-blue-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <AnimatePresence mode="wait" initial={false}>
          <m.span key={playing ? "pause" : "play"} initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.8 }} transition={ITEM}>
            {playing ? <Pause aria-hidden className="size-4 fill-current" /> : <Play aria-hidden className="size-4 translate-x-px fill-current" />}
          </m.span>
        </AnimatePresence>
      </m.button>
    </>
  );
}
