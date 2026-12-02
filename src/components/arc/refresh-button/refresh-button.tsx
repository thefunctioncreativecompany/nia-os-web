"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, animate, m, useMotionValue, useReducedMotion } from "framer-motion";
import type { AnimationPlaybackControls, Transition } from "framer-motion";
import { DURATION, EASE_OUT } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { motionTokens } from "../motion-tokens";
import { MorphText } from "../split-button/split-button";

// beUI's Refresh Button (beui.dev/micro-interactions/refresh-button, MIT; supplied by Ika,
// 2026-11-29): pressing winds the arrows back, then they spin up; while it works the arrowhead
// tucks away and the arc breathes (a "still working" loop, still under reduced motion). On finish
// the spin coasts to land upright and a check takes over as the label morphs. Nia motion: no bounce.

type Phase = "idle" | "refreshing" | "settling" | "updated";

export interface RefreshButtonProps {
  /** Runs the refresh. Return a promise to keep spinning until it settles; reject to go back at once. */
  onRefresh: () => unknown;
  labels?: Partial<{ refresh: string; refreshing: string; updated: string }>;
  /** Show the check and "Updated" when it finishes. Off where finishing means the page moves on. Default: true */
  confirm?: boolean;
  /** "outline": a bordered pill. "quiet": grey words, for plain screens. Default: "outline" */
  look?: "outline" | "quiet";
  disabled?: boolean;
  className?: string;
}

// Spins at least this long, so a quick refresh still reads as one.
const REFRESHING_MS = 1100;
const UPDATED_MS = 1600;

const ease = [...EASE_OUT] as [number, number, number, number];
const easeIn: [number, number, number, number] = [0.55, 0, 1, 0.45];
const FADE: Transition = { duration: DURATION.fast, ease };
const DRAW: Transition = { duration: DURATION.base, ease, delay: 0.06 };
const WIND = { angle: -40, duration: 0.18 };
const SPIN_UP: Transition = { duration: 0.5, ease: easeIn };
const TURN = 0.6;
const SETTLE: Transition = { duration: 0.65, ease };
const BREATHE: Transition = { duration: 1.1, ease: [0.77, 0, 0.175, 1], repeat: Infinity };
const POP = motionTokens.spring.snappy;

export function RefreshButton({ onRefresh, labels, confirm = true, look = "outline", disabled, className }: RefreshButtonProps) {
  const text = { refresh: "Refresh", refreshing: "Refreshing", updated: "Updated", ...labels };
  const reduce = useReducedMotion() ?? false;
  const [phase, setPhase] = useState<Phase>("idle");
  const rotate = useMotionValue(0);
  const spin = useRef<AnimationPlaybackControls | null>(null);
  const mounted = useRef(true);
  useEffect(() => () => void (mounted.current = false), []);

  // Driven from the phase, so a parent re-render never restarts the spin.
  useEffect(() => {
    if (phase === "refreshing" && !reduce) {
      let cancelled = false;
      const run = async () => {
        spin.current = animate(rotate, WIND.angle, { duration: WIND.duration, ease });
        await spin.current;
        if (cancelled) return;
        spin.current = animate(rotate, 360, SPIN_UP);
        await spin.current;
        if (cancelled) return;
        spin.current = animate(rotate, [360, 720], { duration: TURN, ease: "linear", repeat: Infinity });
      };
      void run();
      return () => {
        cancelled = true;
        spin.current?.stop();
      };
    }
    if (phase === "settling") {
      const finish = () => {
        rotate.set(0);
        setPhase(confirm ? "updated" : "idle");
      };
      if (reduce) {
        const id = setTimeout(finish, 0);
        return () => clearTimeout(id);
      }
      // At least half a turn more, so the stop always reads as coasting.
      const target = Math.ceil((rotate.get() + 180) / 360) * 360;
      const controls = animate(rotate, target, SETTLE);
      void controls.then(() => mounted.current && finish());
      return () => controls.stop();
    }
    if (phase === "updated") {
      const id = setTimeout(() => setPhase("idle"), UPDATED_MS);
      return () => clearTimeout(id);
    }
  }, [phase, reduce, rotate, confirm]);

  const refresh = async () => {
    setPhase("refreshing");
    const started = Date.now();
    try {
      await onRefresh();
    } catch {
      if (mounted.current) setPhase("idle");
      return;
    }
    const wait = Math.max(0, REFRESHING_MS - (Date.now() - started));
    setTimeout(() => mounted.current && setPhase("settling"), wait);
  };

  const working = phase === "refreshing" && !reduce;
  const label = phase === "idle" ? text.refresh : phase === "updated" ? text.updated : text.refreshing;

  return (
    <m.button
      type="button"
      disabled={disabled}
      aria-busy={phase === "refreshing" || phase === "settling" || undefined}
      whileTap={reduce || phase !== "idle" ? undefined : { scale: 0.96 }}
      transition={POP}
      onClick={() => {
        if (phase === "idle") void refresh();
      }}
      className={cn(
        "inline-flex items-center rounded-full outline-none transition-colors duration-fast focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50",
        look === "outline" && "h-10 border pr-3 pl-3.5 text-sm font-bold",
        look === "outline" && phase === "idle" && "border-border bg-background text-foreground hover:border-foreground",
        look === "outline" && phase === "updated" && "border-nia-blue/30 bg-nia-blue/10 text-nia-blue",
        look === "outline" && (phase === "refreshing" || phase === "settling") && "border-border text-muted-foreground",
        look === "quiet" && "h-8 px-2 text-small text-muted-foreground hover:text-foreground",
        className,
      )}
    >
      <span className="relative inline-flex size-4 shrink-0">
        <AnimatePresence initial={false}>
          {phase === "updated" ? (
            <m.svg
              key="updated"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="absolute inset-0 size-4"
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduce ? { opacity: 0, transition: FADE } : { opacity: 0, scale: 0.6, transition: FADE }}
              transition={reduce ? FADE : { scale: POP, opacity: FADE }}
            >
              <m.path d="M4.5 12.5l5 5L19.5 7" initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={reduce ? { duration: 0 } : DRAW} />
            </m.svg>
          ) : (
            <m.svg
              key="arrows"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="absolute inset-0 size-4"
              style={{ rotate }}
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduce ? { opacity: 0, transition: FADE } : { opacity: 0, scale: 0.6, transition: FADE }}
              transition={reduce ? FADE : { scale: POP, opacity: FADE }}
            >
              <m.path
                d="M21 12a9 9 0 1 1-2.64-6.36L21 8"
                initial={false}
                animate={working ? { pathLength: [0.9, 0.3, 0.9] } : { pathLength: 1 }}
                transition={working ? { ...BREATHE, delay: WIND.duration } : { duration: DURATION.base, ease }}
              />
              {/* The arrowhead tucks away while it spins and clicks back in at the end. */}
              <m.path
                d="M21 3v5h-5"
                style={{ transformBox: "fill-box", originX: 1, originY: 1 }}
                initial={false}
                animate={working ? { opacity: 0, scale: 0.4 } : { opacity: 1, scale: 1 }}
                transition={working ? { duration: DURATION.fast, ease: easeIn, delay: WIND.duration } : { scale: { ...POP, delay: 0.3 }, opacity: { ...FADE, delay: 0.3 } }}
              />
            </m.svg>
          )}
        </AnimatePresence>
      </span>
      <span className="px-1.5">
        <MorphText text={label} reduced={reduce} />
      </span>
    </m.button>
  );
}

export default RefreshButton;
