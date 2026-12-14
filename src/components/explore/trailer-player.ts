"use client";

import { useEffect, useRef, type RefObject } from "react";

// What Explore's hover trailers share (Ika, 2026-11-19): the rows' cards (trailer-cell.tsx) and
// the Explore all canvas (canvas-trailer.tsx). YouTube's player starts muted (every browser allows
// that), turns the sound on as it starts, and says when the trailer ends.

/** Hover trailers: desktop pointers only; never under reduced motion or a data saver. */
export function canPreview() {
  if (!window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 48rem)").matches) return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  return !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
}

/** YouTube's player for a hover trailer: muted to start, no controls, captions or keyboard. */
export function trailerSrc(id: string) {
  return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&controls=0&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&cc_load_policy=0&disablekb=1&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
}

/** A command to YouTube's player (its iframe API, spoken through postMessage). */
function command(frame: HTMLIFrameElement | null, func: string, args: unknown[] = []) {
  frame?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), "*");
}

/** Asks the player to report its state (it only does once it has heard this). */
export function listenTo(frame: HTMLIFrameElement | null, id: string) {
  frame?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id, channel: "widget" }), "*");
}

/** While `active`, listens to the player in `frame`: turns the sound on as it starts (back to
 * muted if the browser pauses it for that) and calls `onEnded` when the trailer ends. */
export function useTrailerSound(frame: RefObject<HTMLIFrameElement | null>, active: boolean, id: string, onEnded: () => void) {
  const ended = useRef(onEnded);
  useEffect(() => {
    ended.current = onEnded;
  });

  useEffect(() => {
    if (!active) return;
    let unmutedAt = 0;
    // The player can miss a word sent while it's still starting: keep saying it until it answers
    // (as YouTube's own iframe API does).
    let heard = false;
    let tries = 0;
    const listen = window.setInterval(() => {
      if (heard || ++tries > 40) return window.clearInterval(listen);
      listenTo(frame.current, id);
    }, 250);
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || typeof e.data !== "string") return;
      heard = true;
      let state: number | undefined;
      try {
        const data = JSON.parse(e.data) as { event?: string; info?: number | { playerState?: number } | null };
        state = typeof data.info === "number" ? (data.event === "onStateChange" ? data.info : undefined) : data.info?.playerState;
      } catch {
        return;
      }
      if (state === 1 && !unmutedAt) {
        unmutedAt = performance.now();
        command(frame.current, "unMute");
        command(frame.current, "setVolume", [100]);
        // YouTube turns captions on for a video that starts muted; with the sound on they aren't needed.
        command(frame.current, "unloadModule", ["captions"]);
        command(frame.current, "unloadModule", ["cc"]);
      } else if (state === 2 && unmutedAt && performance.now() - unmutedAt < 1500) {
        command(frame.current, "mute");
        command(frame.current, "playVideo");
      } else if (state === 0) {
        ended.current();
      }
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.clearInterval(listen);
      window.removeEventListener("message", onMessage);
    };
  }, [active, id, frame]);
}
