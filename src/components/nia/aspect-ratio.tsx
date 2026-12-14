"use client";

import { m, useReducedMotion } from "framer-motion";

import { SPRING_LAYOUT } from "@/lib/motion";
import { cn } from "@/lib/utils";

// A frame at a given shape (beUI's Aspect Ratio, in Nia's motion): a grey outline centred in its
// box, as wide or as tall as the box allows, that reshapes on a spring when the ratio changes.
// Reduced motion changes shape at once.

/** Width and height, as percentages of a box of `box` (width ÷ height), for a frame of `ratio`. */
function fit(ratio: number, box: number) {
  return ratio >= box ? { width: 100, height: (box / ratio) * 100 } : { width: (ratio / box) * 100, height: 100 };
}

export function AspectRatio({
  ratio,
  box = 4 / 3,
  className,
  children,
}: {
  /** Width ÷ height, e.g. 16 / 9. */
  ratio: number;
  /** The shape of the space the frame sits in. */
  box?: number;
  className?: string;
  /** Shown on top of the frame (a label). */
  children?: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  const { width, height } = fit(ratio > 0 && Number.isFinite(ratio) ? ratio : 1, box);
  return (
    <div className={cn("relative flex w-full items-center justify-center", className)} style={{ aspectRatio: box }}>
      <m.div
        initial={false}
        animate={{ width: `${width}%`, height: `${height}%` }}
        transition={reduce ? { duration: 0 } : SPRING_LAYOUT}
        className="relative rounded-md border-2 border-muted-foreground/40"
      >
        {children}
      </m.div>
    </div>
  );
}

/** A small outline of a shape, for lists of ratios. */
export function RatioShape({ ratio, className }: { ratio: number; className?: string }) {
  const { width, height } = fit(ratio, 1);
  return (
    <svg viewBox="0 0 20 20" aria-hidden className={cn("size-5 shrink-0 text-muted-foreground", className)}>
      <rect x={10 - (width / 100) * 8} y={10 - (height / 100) * 8} width={(width / 100) * 16} height={(height / 100) * 16} rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
