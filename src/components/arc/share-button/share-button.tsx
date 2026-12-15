"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { KeyboardEvent, ReactNode, Ref } from "react";
import { AnimatePresence, m, useIsPresent, useReducedMotion } from "framer-motion";
import type { HTMLMotionProps, Transition } from "framer-motion";
import { Check, Share2, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { DURATION, EASE_OUT, PRESS } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { motionTokens } from "../motion-tokens";

// beUI's Share Button (beui.dev/micro-interactions/share-button, MIT; supplied by Ika, 2026-11-29),
// as a Nia pill reading "Share": pressing it turns the share mark into a close mark and the actions
// arrive in a row, one after another; hovering one names it; choosing one turns it into a check,
// then the row folds away. Nia motion: no bounce.
// The row sits in its own small tray under the button (above it when there's no room below),
// lined up with whichever edge keeps it on screen (Ika, 2026-12-15: beUI's arc covered titles
// and ran off the screen's edge). The tray is drawn over the whole page, so a header or a list
// that clips its contents can't hide it, and it follows the button as the page scrolls.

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
  /** Which way the actions open, when there's room. Default: "bottom" */
  side?: "top" | "bottom";
  disabled?: boolean;
  /** Stretch the pill across its container. */
  fullWidth?: boolean;
  className?: string;
}

const STAGGER_OUT = 0.04;
const STAGGER_IN = 0.025;
const ease = [...EASE_OUT] as [number, number, number, number];
const ARRIVE: Transition = motionTokens.spring.snappy;
const HOVER: Transition = { type: "spring", visualDuration: DURATION.fast, bounce: 0 };
const HOME: Transition = { duration: DURATION.fast, ease };
const DONE_MS = 1000;

/** While it flies home a bubble stops taking input at once. */
function Bubble({ ref, style, ...props }: HTMLMotionProps<"button"> & { ref?: Ref<HTMLButtonElement> }) {
  const isPresent = useIsPresent();
  return <m.button ref={ref} inert={!isPresent} style={{ ...style, pointerEvents: isPresent ? "auto" : "none" }} {...props} />;
}

// Room the tray needs: a 2.5rem bubble each, with the tray's padding and gaps, in CSS pixels.
const trayWidth = (count: number) => count * 40 + 8;
const TRAY_HEIGHT = 56;
const EDGE = 16;
const GAP = 8;

type Place = { down: boolean; right: boolean; style: React.CSSProperties };

export function ShareButton({ actions, label = "Share", ariaLabel, variant = "outline", size = "pill", side = "bottom", disabled, fullWidth, className }: ShareButtonProps) {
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

  // Where the tray opens: under or over the button, from its left or right edge.
  const trayRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<Place>({ down: side === "bottom", right: false, style: {} });
  const measure = (keep?: Place): Place => {
    const r = triggerRef.current?.getBoundingClientRect();
    if (!r) return keep ?? place;
    const roomBelow = window.innerHeight - r.bottom > TRAY_HEIGHT;
    const roomAbove = r.top > TRAY_HEIGHT;
    const down = keep?.down ?? (side === "bottom" ? roomBelow || !roomAbove : !roomAbove && roomBelow);
    const right = keep?.right ?? r.left + trayWidth(actions.length) > window.innerWidth - EDGE;
    return {
      down,
      right,
      style: {
        ...(down ? { top: r.bottom + GAP } : { bottom: window.innerHeight - r.top + GAP }),
        ...(right ? { right: window.innerWidth - r.right } : { left: r.left }),
      },
    };
  };
  const show = () => {
    setPlace(measure());
    setOpen(true);
  };
  // Follow the button while open (keeping the side it opened on).
  useEffect(() => {
    if (!open) return;
    let frame = 0;
    const follow = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setPlace((was) => measure(was)));
    };
    window.addEventListener("scroll", follow, true);
    window.addEventListener("resize", follow);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", follow);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const inside = (node: Node | null) => !!node && (!!rootRef.current?.contains(node) || !!trayRef.current?.contains(node));

  const focusOnOpen = useRef(false);
  useEffect(() => {
    if (!open || !focusOnOpen.current) return;
    focusOnOpen.current = false;
    actionRefs.current[0]?.focus();
  }, [open]);

  const close = () => {
    if (inside(document.activeElement)) triggerRef.current?.focus();
    clearTimeout(timer.current);
    setOpen(false);
    setActive(null);
    setDone(null);
  };

  // A press outside or Escape closes the fan.
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!inside(event.target as Node)) close();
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


  return (
    <div ref={rootRef} className={cn("relative inline-flex", fullWidth && "flex w-full", open && "z-40", className)}>
      {typeof document !== "undefined" &&
        createPortal(
      <AnimatePresence>
        {open ? (
          <m.div
            ref={trayRef}
            key="tray"
            role="group"
            aria-label={ariaLabel ?? label ?? "Share"}
            className={cn(
              "fixed z-50 flex items-center gap-1 rounded-full border border-border bg-background p-1 shadow-elevation-2",
              place.down ? (place.right ? "origin-top-right" : "origin-top-left") : place.right ? "origin-bottom-right" : "origin-bottom-left",
            )}
            style={place.style}
            initial={{ opacity: 0, scale: reduce ? 1 : 0.94, y: reduce ? 0 : place.down ? -4 : 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: reduce ? 1 : 0.94, transition: { ...HOME, delay: reduce ? 0 : (actions.length - 1) * STAGGER_IN } }}
            transition={ARRIVE}
          >
            {actions.map((action, index) => {
              const lifted = active === action.id;
              const finished = done === action.id;
              const from = reduce ? 0 : place.right ? 8 : -8;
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
                    "relative inline-flex size-9 items-center justify-center rounded-full transition-colors duration-fast outline-none",
                    "focus-visible:ring-3 focus-visible:ring-ring/50 [&_svg]:size-4",
                    finished ? "bg-nia-blue text-nia-blue-foreground" : lifted ? "bg-muted text-foreground" : "text-foreground hover:bg-muted",
                  )}
                  initial={{ opacity: 0, x: from }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: from, transition: { ...HOME, delay: reduce ? 0 : (actions.length - 1 - index) * STAGGER_IN } }}
                  transition={{ ...ARRIVE, delay: reduce ? 0 : index * STAGGER_OUT, opacity: { duration: DURATION.fast, ease, delay: reduce ? 0 : index * STAGGER_OUT } }}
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
                      // Its name, on the tray's outer side so it never covers the button.
                      <m.span
                        key={finished ? "done" : "name"}
                        aria-hidden="true"
                        className={cn(
                          "pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-full border border-border bg-background px-2 py-0.5 text-caption font-medium whitespace-nowrap text-foreground",
                          place.down ? "top-full mt-2" : "bottom-full mb-2",
                        )}
                        initial={{ opacity: 0, y: reduce ? 0 : place.down ? -4 : 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, transition: HOME }}
                        transition={HOVER}
                      >
                        {finished && action.doneLabel ? action.doneLabel : action.label}
                      </m.span>
                    ) : null}
                  </AnimatePresence>
                </Bubble>
              );
            })}
          </m.div>
        ) : null}
      </AnimatePresence>,
          document.body,
        )}

      <m.button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-expanded={actions.length > 1 ? open : undefined}
        aria-label={open ? "Close" : ariaLabel}
        whileTap={reduce ? undefined : PRESS}
        transition={motionTokens.spring.snappy}
        // With one action there's nothing to choose: pressing does it.
        onClick={() => (open ? close() : actions.length === 1 ? void actions[0].run() : show())}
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
