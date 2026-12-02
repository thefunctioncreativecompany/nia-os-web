"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import type { Transition } from "framer-motion";
import { Check, Trash2, X } from "lucide-react";
import { DURATION, EASE_OUT } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { motionTokens } from "../motion-tokens";

// beUI's Delete Button (beui.dev/micro-interactions/delete-button, MIT; supplied by Ika,
// 2026-11-29): a round bin that opens into a cross and a red tick, then a spinner while it deletes,
// then a drawn check with Deleted. One pill springs to fit each step. For Nia it keeps the line
// that said what deleting means ("For everyone on the project?") inside the pill while it asks,
// and calls `onDeleted` once Deleted has shown, so the row leaves after the check, not before.

type Phase = "idle" | "confirm" | "deleting" | "deleted";

export interface DeleteButtonProps {
  /** Does the delete. Return a promise; reject (after telling the person why) to go back to the bin. */
  onDelete: () => unknown;
  /** After Deleted has shown: take the row away, leave the page. */
  onDeleted?: () => void;
  /** Names the bin for screen readers, e.g. "Delete Night ride call sheet". */
  label?: string;
  /** A short line beside the cross and tick, e.g. "Delete for good?" */
  question?: string;
  labels?: Partial<{ deleting: string; deleted: string; confirm: string; cancel: string }>;
  disabled?: boolean;
  className?: string;
}

const DELETING_MS = 600;
const DELETED_MS = 900;

const ease = [...EASE_OUT] as [number, number, number, number];
const EXIT: Transition = { duration: DURATION.fast, ease };
const FADE_IN: Transition = { duration: DURATION.fast, ease };
const DRAW: Transition = { duration: DURATION.base, ease, delay: 0.08 };
const SPIN: Transition = { duration: 0.8, ease: "linear", repeat: Infinity };
const SWAP = motionTokens.spring.snappy;
const SPREAD = 10;

export function DeleteButton({ onDelete, onDeleted, label = "Delete", question, labels, disabled = false, className }: DeleteButtonProps) {
  const text = { deleting: "Deleting", deleted: "Deleted", confirm: "Confirm delete", cancel: "Cancel", ...labels };
  const reduce = useReducedMotion() ?? false;
  const [phase, setPhase] = useState<Phase>("idle");
  const mounted = useRef(true);
  useEffect(() => () => void (mounted.current = false), []);

  // The pill springs to the width of the step on show, measured from it after every render (a
  // step's width changes with its words); it only sets a new width when the measure differs.
  const faceRef = useRef<HTMLElement | null>(null);
  const [width, setWidth] = useState<number>();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const next = faceRef.current?.offsetWidth;
    if (next) setWidth((current) => (current === next ? current : next));
  });

  // Focus follows the step a press swapped in: the cross (the safe choice) when asked, the bin after.
  const moveFocus = useRef(false);
  const binRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!moveFocus.current) return;
    if (phase === "confirm") cancelRef.current?.focus();
    if (phase === "idle") binRef.current?.focus();
    if (phase === "confirm" || phase === "idle") moveFocus.current = false;
  }, [phase]);

  // Deleted holds a beat, then the row goes (or the bin comes back).
  useEffect(() => {
    if (phase !== "deleted") return;
    const id = setTimeout(() => {
      if (onDeleted) onDeleted();
      else setPhase("idle");
    }, DELETED_MS);
    return () => clearTimeout(id);
  }, [phase, onDeleted]);

  const pillRef = useRef<HTMLDivElement>(null);
  const go = (next: Phase) => {
    moveFocus.current = Boolean(pillRef.current?.contains(document.activeElement));
    setPhase(next);
  };

  const confirm = async () => {
    if (pillRef.current?.contains(document.activeElement)) pillRef.current.focus();
    setPhase("deleting");
    const started = Date.now();
    try {
      await onDelete();
    } catch {
      if (mounted.current) go("idle");
      return;
    }
    const wait = Math.max(0, DELETING_MS - (Date.now() - started));
    setTimeout(() => mounted.current && setPhase("deleted"), wait);
  };

  const blur = reduce ? "blur(0px)" : "blur(3px)";
  const face = {
    initial: { opacity: 0, scale: reduce ? 1 : 0.8, filter: blur },
    animate: { opacity: 1, scale: 1, filter: "blur(0px)" },
    exit: { opacity: 0, scale: reduce ? 1 : 0.8, filter: blur, transition: EXIT },
    transition: { ...SWAP, opacity: FADE_IN },
  };
  const side = (offset: number) => ({
    initial: { opacity: 0, x: reduce ? 0 : offset, scale: reduce ? 1 : 0.6 },
    animate: { opacity: 1, x: 0, scale: 1 },
    exit: { opacity: 0, x: reduce ? 0 : offset, scale: reduce ? 1 : 0.6, transition: EXIT },
    transition: { ...SWAP, opacity: FADE_IN },
  });
  const round = "inline-flex size-6 shrink-0 items-center justify-center rounded-full outline-none transition-colors duration-fast focus-visible:ring-3 focus-visible:ring-ring/50 [&_svg]:size-3.5";
  const setFace = (node: HTMLElement | null) => {
    if (node) faceRef.current = node;
  };

  return (
    <m.div
      ref={pillRef}
      tabIndex={-1}
      initial={false}
      animate={width ? { width } : undefined}
      transition={reduce ? { duration: 0 } : SWAP}
      onKeyDown={(event) => {
        if (event.key === "Escape" && phase === "confirm") go("idle");
      }}
      onBlur={(event) => {
        if (phase === "confirm" && !event.currentTarget.contains(event.relatedTarget as Node | null)) setPhase("idle");
      }}
      className={cn(
        "relative inline-flex h-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-small font-medium outline-none",
        phase !== "idle" && "bg-background ring-1 ring-border ring-inset",
        disabled && "pointer-events-none opacity-50",
        className,
      )}
    >
      <AnimatePresence initial={false} mode="popLayout">
        {phase === "idle" ? (
          <m.button
            key="idle"
            ref={(node) => {
              binRef.current = node;
              setFace(node);
            }}
            type="button"
            disabled={disabled}
            aria-label={label}
            onClick={() => go("confirm")}
            whileTap={reduce ? undefined : { scale: 0.9 }}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors duration-fast hover:bg-muted hover:text-nia-danger focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50 [&_svg]:size-4"
            {...face}
          >
            <Trash2 aria-hidden="true" />
          </m.button>
        ) : phase === "confirm" ? (
          <m.div
            key="confirm"
            ref={setFace}
            // Pressing either button keeps focus where it is, so the blur that cancels never fires first.
            onPointerDown={(event) => event.preventDefault()}
            className="flex shrink-0 items-center gap-1 px-1"
          >
            {question ? (
              <m.span className="pr-1 pl-2 whitespace-nowrap text-foreground" {...face}>
                {question}
              </m.span>
            ) : null}
            <m.button
              ref={cancelRef}
              type="button"
              aria-label={text.cancel}
              onClick={() => go("idle")}
              className={cn(round, "text-muted-foreground hover:bg-muted hover:text-foreground")}
              {...side(SPREAD)}
            >
              <X aria-hidden="true" />
            </m.button>
            <m.button
              type="button"
              aria-label={text.confirm}
              onClick={() => void confirm()}
              className={cn(round, "bg-nia-danger text-background hover:bg-nia-danger/90")}
              {...side(-SPREAD)}
            >
              <Check aria-hidden="true" strokeWidth={2.5} />
            </m.button>
          </m.div>
        ) : phase === "deleting" ? (
          <m.span key="deleting" ref={setFace} role="status" aria-label={text.deleting} className="inline-flex size-8 shrink-0 items-center justify-center text-nia-danger" {...face}>
            <m.svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" aria-hidden="true" className="size-4" animate={reduce ? undefined : { rotate: 360 }} transition={SPIN}>
              <circle cx="12" cy="12" r="8" className="opacity-25" />
              <path d="M12 4a8 8 0 0 1 8 8" />
            </m.svg>
          </m.span>
        ) : (
          <m.span key="deleted" ref={setFace} role="status" className="inline-flex h-8 shrink-0 items-center gap-1.5 pr-3 pl-2.5 whitespace-nowrap text-muted-foreground" {...face}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-4 text-foreground">
              <m.path d="M4.5 12.5l5 5L19.5 7" initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={reduce ? { duration: 0 } : DRAW} />
            </svg>
            {text.deleted}
          </m.span>
        )}
      </AnimatePresence>
    </m.div>
  );
}

export default DeleteButton;
