"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode, Ref } from "react";
import { AnimatePresence, m, useIsPresent, useReducedMotion } from "framer-motion";
import type { HTMLMotionProps, Transition } from "framer-motion";
import { Check, Share2, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { DURATION, EASE_OUT, PRESS } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { motionTokens } from "../motion-tokens";

// beUI's Share Button (beui.dev/micro-interactions/share-button, MIT; supplied by Ika, 2026-11-29),
// as a Nia pill reading "Share": pressing it turns the share mark into a close mark and fans the
// actions out on an arc, one after another; hovering one lifts it and names it; choosing one turns
// it into a check, then the fan folds home, last out first in. Nia motion: no bounce.

export interface ShareAction {
  id: string;
  /** Named beside the bubble on hover or focus, and read as its label. */
  label: string;
  icon: ReactNode;
  /** Shown once it's done, e.g. "Copied". */
  doneLabel?: string;
  /** Does the sharing. Return a promise to show the check once it settles; reject to keep the fan open. */
  run: () => unknown;
}

export interface ShareButtonProps {
  actions: ShareAction[];
  /** The pill's words. Default: "Share" */
  label?: string;
  variant?: "default" | "outline" | "secondary" | "ghost";
  /** `icon`: a round button with the share mark alone (pass `label=""` and `ariaLabel`). */
  size?: "pill" | "md" | "compact" | "sm" | "icon";
  /** Names an icon-only button for screen readers. */
  ariaLabel?: string;
  /** Which way the fan opens. Default: "top" */
  side?: "top" | "bottom";
  disabled?: boolean;
  /** Stretch the pill across its container. */
  fullWidth?: boolean;
  className?: string;
}

// The fan: actions sit on an arc from upper left to upper right (or lower, with side="bottom").
const ARC_FROM = 150;
const ARC_TO = 30;
const STAGGER_OUT = 0.04;
const STAGGER_IN = 0.025;
const ease = [...EASE_OUT] as [number, number, number, number];
const FAN: Transition = motionTokens.spring.snappy;
const HOVER: Transition = { type: "spring", visualDuration: DURATION.fast, bounce: 0 };
const HOME: Transition = { duration: DURATION.fast, ease };
const DONE_MS = 1000;

function spot(index: number, count: number, radius: number, down: boolean) {
  const angle = count === 1 ? 90 : ARC_FROM - ((ARC_FROM - ARC_TO) * index) / (count - 1);
  const radians = (angle * Math.PI) / 180;
  const y = Math.sin(radians) * radius;
  return { x: Math.cos(radians) * radius, y: down ? y : -y };
}

// A name sits on the outer side of its bubble, so it never lands on a neighbour.
const NAME_SIDE = {
  left: { className: "top-1/2 right-full mr-2 -translate-y-1/2", from: { x: 4, y: 0 } },
  right: { className: "top-1/2 left-full ml-2 -translate-y-1/2", from: { x: -4, y: 0 } },
  top: { className: "bottom-full left-1/2 mb-2 -translate-x-1/2", from: { x: 0, y: 4 } },
  bottom: { className: "top-full left-1/2 mt-2 -translate-x-1/2", from: { x: 0, y: -4 } },
} as const;

/** While it flies home a bubble stops taking input at once. */
function Bubble({ ref, style, ...props }: HTMLMotionProps<"button"> & { ref?: Ref<HTMLButtonElement> }) {
  const isPresent = useIsPresent();
  return <m.button ref={ref} inert={!isPresent} style={{ ...style, pointerEvents: isPresent ? "auto" : "none" }} {...props} />;
}

export function ShareButton({ actions, label = "Share", ariaLabel, variant = "outline", size = "pill", side = "top", disabled, fullWidth, className }: ShareButtonProps) {
  const reduce = useReducedMotion() ?? false;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  // Touch screens send pointer-enter on tap; only a real pointer lifts a bubble on hover.
  const canHover = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const actionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  // The arc clears the pill, however wide its words make it.
  const [radius, setRadius] = useState(72);
  useLayoutEffect(() => {
    const width = triggerRef.current?.offsetWidth ?? 0;
    setRadius(Math.max(64, width / 2 + 24));
  }, [label, size]);

  const focusOnOpen = useRef(false);
  useEffect(() => {
    if (!open || !focusOnOpen.current) return;
    focusOnOpen.current = false;
    actionRefs.current[0]?.focus();
  }, [open]);

  const close = () => {
    if (rootRef.current?.contains(document.activeElement)) triggerRef.current?.focus();
    clearTimeout(timer.current);
    setOpen(false);
    setActive(null);
    setDone(null);
  };

  // A press outside or Escape closes the fan.
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close();
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const run = async (action: ShareAction) => {
    if (done) return;
    try {
      await action.run();
    } catch {
      return;
    }
    setDone(action.id);
    setActive(action.id);
    timer.current = setTimeout(close, DONE_MS);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const index = actionRefs.current.indexOf(document.activeElement as HTMLButtonElement);
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step || index === -1) return;
    event.preventDefault();
    actionRefs.current[(index + step + actions.length) % actions.length]?.focus();
  };

  const down = side === "bottom";

  return (
    <div ref={rootRef} className={cn("relative inline-flex", fullWidth && "flex w-full", open && "z-40", className)}>
      <AnimatePresence>
        {open
          ? actions.map((action, index) => {
              const { x, y } = spot(index, actions.length, radius, down);
              const lifted = active === action.id;
              const finished = done === action.id;
              const name = NAME_SIDE[x < -radius / 3 ? "left" : x > radius / 3 ? "right" : down ? "bottom" : "top"];
              const lift = down ? 3 : -3;
              return (
                <Bubble
                  key={action.id}
                  ref={(node) => {
                    actionRefs.current[index] = node;
                  }}
                  type="button"
                  aria-label={finished && action.doneLabel ? action.doneLabel : action.label}
                  onClick={() => void run(action)}
                  onKeyDown={onKeyDown}
                  onPointerEnter={() => canHover() && setActive(action.id)}
                  onPointerLeave={() => !done && setActive(null)}
                  onFocus={() => setActive(action.id)}
                  onBlur={() => !done && setActive((current) => (current === action.id ? null : current))}
                  className={cn(
                    "absolute top-1/2 left-1/2 -mt-5 -ml-5 inline-flex size-10 items-center justify-center rounded-full border shadow-elevation-2 transition-colors duration-fast outline-none",
                    "focus-visible:ring-3 focus-visible:ring-ring/50 [&_svg]:size-4",
                    lifted ? "z-30" : "z-10",
                    finished ? "border-nia-blue bg-nia-blue text-nia-blue-foreground" : "border-border bg-background text-foreground hover:bg-muted",
                  )}
                  initial={{ x: 0, y: 0, scale: reduce ? 1 : 0.3, opacity: 0 }}
                  animate={{ x, y: lifted && !reduce ? y + lift : y, scale: lifted && !reduce ? 1.08 : 1, opacity: 1 }}
                  exit={{
                    x: reduce ? x : 0,
                    y: reduce ? y : 0,
                    scale: reduce ? 1 : 0.3,
                    opacity: 0,
                    transition: { ...HOME, delay: reduce ? 0 : (actions.length - 1 - index) * STAGGER_IN },
                  }}
                  transition={{
                    ...(active ? HOVER : FAN),
                    delay: active || reduce ? 0 : index * STAGGER_OUT,
                    opacity: { duration: DURATION.fast, ease, delay: reduce ? 0 : index * STAGGER_OUT },
                  }}
                >
                  <AnimatePresence initial={false} mode="popLayout">
                    <m.span
                      key={finished ? "done" : "icon"}
                      aria-hidden="true"
                      className="inline-flex"
                      initial={{ opacity: 0, scale: reduce ? 1 : 0.5, rotate: reduce ? 0 : -30 }}
                      animate={{ opacity: 1, scale: 1, rotate: 0 }}
                      exit={{ opacity: 0, scale: reduce ? 1 : 0.5, transition: HOME }}
                      transition={motionTokens.spring.snappy}
                    >
                      {finished ? <Check strokeWidth={2.5} /> : action.icon}
                    </m.span>
                  </AnimatePresence>
                  <AnimatePresence>
                    {lifted ? (
                      <m.span
                        key={finished ? "done" : "name"}
                        aria-hidden="true"
                        className={cn("pointer-events-none absolute rounded-full border border-border bg-background px-2 py-0.5 text-caption font-medium whitespace-nowrap text-foreground", name.className)}
                        initial={{ opacity: 0, ...(reduce ? {} : name.from) }}
                        animate={{ opacity: 1, x: 0, y: 0 }}
                        exit={{ opacity: 0, ...(reduce ? {} : name.from), transition: HOME }}
                        transition={HOVER}
                      >
                        {finished && action.doneLabel ? action.doneLabel : action.label}
                      </m.span>
                    ) : null}
                  </AnimatePresence>
                </Bubble>
              );
            })
          : null}
      </AnimatePresence>

      <m.button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-expanded={actions.length > 1 ? open : undefined}
        aria-label={open ? "Close" : ariaLabel}
        whileTap={reduce ? undefined : PRESS}
        transition={motionTokens.spring.snappy}
        // With one action there's nothing to choose: pressing does it.
        onClick={() => (open ? close() : actions.length === 1 ? void actions[0].run() : setOpen(true))}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") focusOnOpen.current = !open;
        }}
        className={cn(buttonVariants({ variant, size }), "relative z-20", fullWidth && "w-full", open && variant !== "default" && "bg-muted")}
      >
        <span className="relative inline-flex size-4">
          <AnimatePresence initial={false} mode="popLayout">
            <m.span
              key={open ? "close" : "share"}
              aria-hidden="true"
              className="inline-flex"
              initial={{ opacity: 0, rotate: reduce ? 0 : open ? -90 : 90, scale: reduce ? 1 : 0.6 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: reduce ? 0 : open ? 90 : -90, scale: reduce ? 1 : 0.6, transition: HOME }}
              transition={motionTokens.spring.snappy}
            >
              {open ? <X /> : <Share2 />}
            </m.span>
          </AnimatePresence>
        </span>
        {label}
      </m.button>
    </div>
  );
}

export default ShareButton;
