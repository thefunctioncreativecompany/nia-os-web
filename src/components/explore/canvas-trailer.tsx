"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import Image from "next/image";
import { preconnect } from "react-dom";

import { cn } from "@/lib/utils";
import type { Video } from "@/lib/explore";
import { servedSized } from "@/lib/served-sized";
import { wideCoverFor } from "@/features/explore/made-in-africa";
import { hoverVideoId } from "@/features/explore/items";
import type { LibraryItem } from "@/features/explore/library";
import { VideoThumbnail } from "./video-thumbnail";
import { canPreview, listenTo, trailerSrc, useTrailerSound } from "./trailer-player";

// Trailers on the Explore all canvas (Ika, 2026-11-21), as in Explore's rows (trailer-cell.tsx):
// resting on a tile for about a third of a second opens a 16:9 frame as tall as a poster (about 515 ×
// 290 on desktop), drawn open from the tile over its neighbours (the canvas's tiles can't move
// aside like a row's). The trailer's still shows first while YouTube's player loads behind it,
// then the player fades in and plays, with sound where the browser allows it. The frame stays clear of the canvas's top bar, its help
// line and the Send feedback button (nothing may cover YouTube's player). Leaving the frame closes
// it (the player fades, then the frame closes back into its tile); moving to another tile hands
// over; dragging, scrolling or the arrow keys close it, and nothing opens while the canvas moves.
// A click on the frame opens the title, as the tile would. One at a time; desktop mouse only;
// never under reduced motion or a data saver. Portrait creator films and films on Instagram don't
// play (as in the rows).

export type Rect = { x: number; y: number; w: number; h: number };
type Target = { key: string; item: LibraryItem; id: string; tile: Rect; frame: Rect };
type Frame = Target & { open: boolean };
type Player = "off" | "loading" | "shown" | "leaving";

/** How long the pointer rests before the trailer opens: passing across the canvas opens nothing.
 * Shorter than the rows' (450ms): Ika, 2026-11-21, "very slow". */
const INTENT_MS = 300;
/** With a trailer open, how long the pointer rests on the next tile before they hand over. */
const HAND_OFF_MS = 150;
/** How long a trailer stays open after the pointer leaves it. */
const CLOSE_GRACE_MS = 250;
/** How long after the canvas last moved before a trailer may open. */
const SETTLE_MS = 200;
/** Explore's `duration-lift`: the frame opening or closing. The player loads meanwhile (the frame
 * is its full size from the start, only cut down, so YouTube's player never resizes). */
const OPEN_MS = 600;
/** The player fading out before the frame closes. */
const FADE_MS = 160;

export function useCanvasTrailer({
  place,
  onActivate,
  onPlaying,
}: {
  /** Where the frame for a tile goes (canvas coordinates). */
  place: (tile: Rect) => Rect;
  /** A click on the frame: open the title, as the tile would. */
  onActivate: (item: LibraryItem) => void;
  /** A trailer opened (true) or closed (false). */
  onPlaying: (on: boolean) => void;
}) {
  const [frames, setFrames] = useState<Frame[]>([]);
  const [live, setLive] = useState<string | null>(null);
  const [player, setPlayer] = useState<Player>("off");
  const iframe = useRef<HTMLIFrameElement>(null);
  const latest = useRef({ place, onActivate, onPlaying });
  useEffect(() => {
    latest.current = { place, onActivate, onPlaying };
  });

  const api = useMemo(() => {
    const t = { intent: 0, closing: 0, stage: 0, close: 0, clear: 0 };
    // The open trailer's tile, and when the canvas last moved.
    const now: { key: string | null; moved: number } = { key: null, moved: 0 };
    /** Two frames on, so what was just drawn closed can then ease open. */
    const later = (fn: () => void) => requestAnimationFrame(() => requestAnimationFrame(fn));
    /** Frames other than the open one close, and are taken away once closed. */
    const settle = (delay: number) => {
      window.clearTimeout(t.close);
      window.clearTimeout(t.clear);
      t.close = window.setTimeout(() => setFrames((f) => f.map((x) => (x.key === now.key ? x : { ...x, open: false }))), delay);
      t.clear = window.setTimeout(() => setFrames((f) => f.filter((x) => x.key === now.key)), delay + OPEN_MS);
    };

    // The pointer is "in" while it's over the open frame or the tile it came from (the frame
    // starts as narrow as the tile, so the tile's edges are briefly outside it).
    const inside = (el: EventTarget | null) => {
      if (!now.key || !(el instanceof Element)) return false;
      const hit = el.closest<HTMLElement>("[data-trailer], [data-tile]");
      return !!hit && (hit.dataset.trailer ?? hit.dataset.tile) === now.key;
    };
    const outside = (e: PointerEvent) => {
      if (inside(e.target)) {
        window.clearTimeout(t.closing);
        t.closing = 0;
      } else if (!t.closing) t.closing = window.setTimeout(() => hide(), CLOSE_GRACE_MS);
    };

    const show = (target: Target) => {
      const handOff = now.key !== null;
      now.key = target.key;
      setLive(target.key);
      window.clearTimeout(t.closing);
      t.closing = 0;
      // The player starts loading now, hidden, and fades in once it has loaded.
      setPlayer("loading");
      setFrames((f) => [...f.filter((x) => x.key !== target.key).map((x) => ({ ...x, open: false })), { ...target, open: false }]);
      later(() => {
        if (now.key === target.key) setFrames((f) => f.map((x) => (x.key === target.key ? { ...x, open: true } : x)));
      });
      window.clearTimeout(t.stage);
      settle(0);
      if (!handOff) {
        document.addEventListener("pointermove", outside);
        latest.current.onPlaying(true);
      }
    };

    const hide = () => {
      window.clearTimeout(t.intent);
      window.clearTimeout(t.closing);
      t.closing = 0;
      if (!now.key) return;
      now.key = null;
      setLive(null);
      document.removeEventListener("pointermove", outside);
      latest.current.onPlaying(false);
      window.clearTimeout(t.stage);
      setPlayer((p) => (p === "off" ? "off" : "leaving"));
      t.stage = window.setTimeout(() => setPlayer("off"), FADE_MS);
      // The player fades first, then the frame closes back into its tile.
      settle(FADE_MS);
    };

    return {
      hide,
      /** The pointer arrived on a tile. */
      enter(e: ReactPointerEvent, key: string, item: LibraryItem, tile: Rect) {
        window.clearTimeout(t.intent);
        if (e.pointerType !== "mouse" || key === now.key || !canPreview()) return;
        // Portrait creator films don't play (as in the rows).
        if (item.aspect && item.aspect < 1) return;
        const id = hoverVideoId(item.slug);
        if (!id) return;
        t.intent = window.setTimeout(
          () => {
            if (performance.now() - now.moved < SETTLE_MS) return;
            show({ key, item, id, tile, frame: latest.current.place(tile) });
          },
          now.key ? HAND_OFF_MS : INTENT_MS,
        );
      },
      /** The pointer left a tile before its trailer opened. */
      leave() {
        window.clearTimeout(t.intent);
      },
      /** The canvas moved: close, and open nothing until it rests. */
      moved() {
        now.moved = performance.now();
        window.clearTimeout(t.intent);
        if (now.key) hide();
      },
      activate(item: LibraryItem) {
        hide();
        latest.current.onActivate(item);
      },
      dispose() {
        Object.values(t).forEach((id) => window.clearTimeout(id));
        document.removeEventListener("pointermove", outside);
      },
    };
  }, []);

  useEffect(() => api.dispose, [api]);

  // Where trailers can play, open the way to YouTube ahead of the first one (its player page, its
  // scripts and its stills), so the first trailer starts sooner.
  useEffect(() => {
    if (!canPreview()) return;
    preconnect("https://www.youtube-nocookie.com");
    preconnect("https://www.youtube.com");
    preconnect("https://i.ytimg.com");
  }, []);

  // YouTube's player: the sound turns on as it starts; the frame closes when the trailer ends.
  useTrailerSound(iframe, player !== "off", live ?? "", api.hide);

  const overlay = frames.map((f) => {
    const still = wideCoverFor(f.item.slug);
    const thumb: Video = { provider: "youtube", video_id: f.id, kind: "trailer", label: null, channel: null, is_official: true, is_primary: true, season_id: null };
    // Closed, the frame is cut down to its tile; open, it shows whole.
    const cut = [
      f.tile.y - f.frame.y,
      f.frame.x + f.frame.w - (f.tile.x + f.tile.w),
      f.frame.y + f.frame.h - (f.tile.y + f.tile.h),
      f.tile.x - f.frame.x,
    ].map((n) => `${Math.max(0, Math.round(n))}px`);
    const style: CSSProperties = {
      left: f.frame.x,
      top: f.frame.y,
      width: f.frame.w,
      height: f.frame.h,
      clipPath: f.open ? "inset(0 round var(--radius-lg))" : `inset(${cut.join(" ")} round var(--radius-lg))`,
      transition: f.open
        ? "clip-path var(--duration-lift) var(--ease-glide), opacity var(--duration-slow) var(--ease-out)"
        : "clip-path var(--duration-lift) var(--ease-glide), opacity var(--duration-slow) var(--ease-out) 200ms",
    };
    const playing = f.key === live && player !== "off";
    return (
      <div
        key={f.key}
        aria-hidden
        data-trailer={f.key}
        onClick={() => api.activate(f.item)}
        style={style}
        className={cn("absolute z-[4] overflow-hidden bg-muted", f.open ? "cursor-pointer opacity-100" : "pointer-events-none opacity-0")}
      >
        {/* The trailer's own still: what the frame opens onto, and what the player starts from. */}
        {still ? (
          <Image src={still.image} unoptimized={servedSized(still.image)} alt="" fill sizes={`${f.frame.w}px`} draggable={false} className="object-cover" />
        ) : (
          <VideoThumbnail key={f.id} video={thumb} sizes={`${f.frame.w}px`} />
        )}
        {playing && (
          <iframe
            ref={iframe}
            title={`${f.item.title}, trailer`}
            src={trailerSrc(f.id)}
            allow="autoplay; encrypted-media"
            tabIndex={-1}
            onLoad={() => {
              listenTo(iframe.current, f.key);
              setPlayer((p) => (p === "loading" ? "shown" : p));
            }}
            // Clicks reach the frame (the title's page); YouTube's controls never show.
            className={cn("pointer-events-none absolute inset-0 size-full border-0 transition-opacity ease-out", player === "shown" ? "opacity-100 duration-slow" : "opacity-0 duration-fast")}
          />
        )}
      </div>
    );
  });

  return { ...api, live, overlay };
}
