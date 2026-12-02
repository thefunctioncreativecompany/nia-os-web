"use client";

import { useId, useState } from "react";
import { m, useReducedMotion } from "framer-motion";
import type { Transition } from "framer-motion";
import { buttonVariants } from "@/components/ui/button";
import { DURATION, EASE_OUT } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { motionTokens } from "../motion-tokens";

// beUI's Mute Toggle (beui.dev micro-interactions, MIT; supplied by Ika, 2026-11-29), as a Nia
// circle button. Muting recoils the speaker, folds the waves back in from the outside, then cuts a
// slash through it; unmuting lifts the slash, the speaker pumps, the waves come back out from the
// inside and one pulse ripples past them. Nia motion: no bounce; reduced motion just swaps.

export interface MuteToggleProps {
  muted: boolean;
  onMutedChange: (muted: boolean) => void;
  /** Read by screen readers alongside the pressed state. Default: "Mute" */
  label?: string;
  variant?: "outline" | "ghost" | "secondary";
  className?: string;
}

const SPEAKER = "M11 5L6 9H3v6h3l5 4V5z";
const INNER = "M15.5 8.5a5 5 0 0 1 0 7";
const OUTER = "M18.5 5.5a9.5 9.5 0 0 1 0 13";
const SLASH = "M3 3l18 18";

const ease = [...EASE_OUT] as [number, number, number, number];
const FOLD: Transition = { duration: DURATION.fast, ease: [0.55, 0, 1, 0.45] };
const CUT: Transition = { duration: 0.22, ease };
const FADE: Transition = { duration: DURATION.fast, ease };
const STAGGER = 0.07;
const CUT_DELAY = 0.12;
const RIPPLE: Transition = { duration: 0.6, ease, delay: 0.2 };
const SPRING = motionTokens.spring.snappy;
const instant: Transition = { duration: 0 };

export function MuteToggle({ muted, onMutedChange, label = "Mute", variant = "outline", className }: MuteToggleProps) {
  const reduce = useReducedMotion() ?? false;
  const mask = `mute-gap-${useId().replace(/:/g, "")}`;

  // Each unmute sends one pulse.
  const [seen, setSeen] = useState(muted);
  const [pulse, setPulse] = useState(0);
  if (seen !== muted) {
    setSeen(muted);
    if (!muted) setPulse((value) => value + 1);
  }

  // Waves shrink toward the speaker, so they read as going back into it.
  const wave = (step: number) => ({
    initial: false as const,
    style: { originX: 0, originY: 0.5 },
    animate: { scale: muted && !reduce ? 0.3 : 1, opacity: muted ? 0 : 1 },
    transition: muted
      ? { scale: reduce ? instant : { ...FOLD, delay: step * STAGGER }, opacity: { ...FOLD, delay: step * STAGGER } }
      : { scale: reduce ? instant : { ...SPRING, delay: CUT_DELAY + step * STAGGER }, opacity: { ...FADE, delay: (reduce ? 0 : CUT_DELAY) + step * STAGGER } },
  });
  const slash = {
    initial: false as const,
    animate: { pathLength: muted ? 1 : 0 },
    transition: reduce ? instant : muted ? { ...CUT, delay: CUT_DELAY } : FOLD,
  };

  return (
    <m.button
      type="button"
      aria-pressed={muted}
      aria-label={label}
      whileTap={reduce ? undefined : { scale: 0.92 }}
      transition={SPRING}
      onClick={() => onMutedChange(!muted)}
      className={cn(buttonVariants({ variant, size: "icon" }), muted ? "text-muted-foreground" : "text-foreground", className)}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-4 overflow-visible">
        <defs>
          {/* The slash cuts a gap through the speaker as it draws. */}
          <mask id={mask} maskUnits="userSpaceOnUse" x="-4" y="-4" width="32" height="32">
            <rect x="-4" y="-4" width="32" height="32" fill="white" stroke="none" />
            <m.path d={SLASH} stroke="black" strokeWidth={5.5} {...slash} />
          </mask>
        </defs>
        <g mask={`url(#${mask})`}>
          <m.path
            d={SPEAKER}
            style={{ originX: 1, originY: 0.5 }}
            initial={false}
            animate={reduce ? { x: 0, scale: 1 } : muted ? { x: [0, -1.5, 0], scale: 1 } : { x: 0, scale: [1, 1.14, 1] }}
            transition={muted ? { duration: 0.3, ease } : { duration: 0.34, ease, delay: CUT_DELAY }}
          />
          <m.path d={INNER} {...wave(muted ? 1 : 0)} />
          <m.path d={OUTER} {...wave(muted ? 0 : 1)} />
          {pulse > 0 && !muted && !reduce ? (
            <m.path key={pulse} d={OUTER} style={{ originX: 0, originY: 0.5 }} initial={{ x: 0, scale: 1, opacity: 0 }} animate={{ x: 4, scale: 1.18, opacity: [0, 0.5, 0] }} transition={RIPPLE} />
          ) : null}
        </g>
        <m.path d={SLASH} {...slash} />
      </svg>
    </m.button>
  );
}

export default MuteToggle;
