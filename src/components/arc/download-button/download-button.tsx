"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import * as DropdownPrimitive from "@radix-ui/react-dropdown-menu";
import {
  AnimatePresence,
  animate,
  m,
  useMotionTemplate,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import type { AnimationPlaybackControls, Transition } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { DURATION, EASE_OUT } from "@/lib/motion";
import { motionTokens } from "../motion-tokens";
import { MorphText } from "../split-button/split-button";
import split from "../split-button/split-button.module.css";
import styles from "./download-button.module.css";

// beUI's Download Button (beui.dev/micro-interactions/download-button, MIT; supplied by Ika,
// 2026-11-29), on Nia's split button: the whole pill is the progress bar. Nia Blue sweeps across
// as the file is made, the label turns white where the fill has reached (the content is drawn
// twice and the top copy is clipped to the progress), then the pill folds into a round check
// and opens back out. Nia's motion: no bounce, fast/base/slow, and the arrow and stripes are a
// "still working" loop that stops under reduced motion.

/** Moves the fill: call with progress from 0 to 1. Without calls the fill creeps on its own. */
export type ReportProgress = (progress: number) => void;

export interface DownloadAction {
  label: string;
  icon?: ReactNode;
  /** A download: the pill fills while it runs. Reject to put the button back. */
  onDownload?: (report: ReportProgress) => unknown;
  /** Anything else in the menu (Print). */
  onSelect?: () => void;
}

export interface DownloadButtonProps {
  /** The main action's name, e.g. "Download PDF". */
  label: string;
  /** The main download. */
  onDownload: (report: ReportProgress) => unknown;
  /** Other formats, in the menu beside it. */
  actions?: DownloadAction[];
  variant?: "primary" | "secondary";
  disabled?: boolean;
  className?: string;
}

type Phase = "idle" | "downloading" | "done";

// The round check holds this long before it opens back into the button.
const DONE_MS = 1100;
// A download shows at least this long, so a file made at once still reads as a sweep.
const MIN_MS = 600;
// With no reports the fill creeps towards this over CREEP seconds, then waits for the file.
const CREEP_TO = 0.9;
const CREEP = 2.4;

const FADE: Transition = { duration: DURATION.fast, ease: [...EASE_OUT] };
const FOLD = motionTokens.spring.morph;
// Critically damped, so uneven reports become a steady sweep that never runs past the end.
const GLIDE = { stiffness: 700, damping: 50, mass: 0.5 };
// While it works, an arrow keeps dropping into the tray and the stripes drift.
const DROP: Transition = { duration: 0.9, ease: [0.55, 0, 1, 0.45], repeat: Infinity, times: [0, 0.6, 1] };
const DRIFT: Transition = { duration: 0.7, ease: "linear", repeat: Infinity };

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function DownloadButton({ label, onDownload, actions = [], variant = "secondary", disabled, className }: DownloadButtonProps) {
  const reduce = useReducedMotion() ?? false;
  const [phase, setPhase] = useState<Phase>("idle");
  // True from the press until the colour has drained, so the menu half stays tucked away.
  const [busy, setBusy] = useState(false);
  const [percent, setPercent] = useState(0);

  const target = useMotionValue(0);
  const smooth = useSpring(target, GLIDE);
  const progress = reduce ? target : smooth;
  const right = useTransform(progress, (value) => `${(1 - value) * 100}%`);
  const clip = useMotionTemplate`inset(0 ${right} 0 0)`;
  // The bright leading edge rides the front of the fill, moved by transform only.
  const edgeX = useTransform(progress, (value) => `${(value - 1) * 100}%`);
  const fillOpacity = useMotionValue(0);
  useMotionValueEvent(progress, "change", (value) => setPercent(Math.round(Math.min(1, Math.max(0, value)) * 100)));

  // The pill's width: the row's width at rest, its own height when folded into a circle.
  const wrapRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const width = useMotionValue<number | string>("100%");
  const [size, setSize] = useState(0);
  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setSize(group.offsetHeight));
    observer.observe(group);
    return () => observer.disconnect();
  }, []);

  const creep = useRef<AnimationPlaybackControls | null>(null);
  const drain = useRef<AnimationPlaybackControls | null>(null);
  const mounted = useRef(true);
  useEffect(() => () => {
    mounted.current = false;
    creep.current?.stop();
    drain.current?.stop();
  }, []);

  const report: ReportProgress = (value) => {
    creep.current?.stop();
    target.set(Math.min(1, Math.max(0, value)));
  };

  const fold = (closed: boolean) => {
    const full = wrapRef.current?.offsetWidth ?? 0;
    if (reduce || !full || !size) return void width.set(closed ? size || "100%" : "100%");
    if (closed) void animate(width, [full, size], FOLD);
    else void animate(width, [size, full], { ...FOLD, onComplete: () => width.set("100%") });
  };

  // Done: hold the check, open back into the button as the colour drains, then reset under it.
  useEffect(() => {
    if (phase !== "done") return;
    const id = setTimeout(() => {
      setPhase("idle");
      fold(false);
      const controls = animate(fillOpacity, 0, { duration: DURATION.base, ease: [...EASE_OUT] });
      drain.current = controls;
      void controls.then(() => {
        if (drain.current !== controls) return;
        drain.current = null;
        target.jump(0);
        smooth.jump(0);
        setBusy(false);
      });
    }, DONE_MS);
    return () => clearTimeout(id);
    // fold reads refs and motion values only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const start = async (run: (report: ReportProgress) => unknown) => {
    if (busy) return;
    drain.current?.stop();
    drain.current = null;
    target.jump(0);
    smooth.jump(0);
    fillOpacity.set(1);
    setBusy(true);
    setPhase("downloading");
    creep.current = animate(target, CREEP_TO, { duration: CREEP, ease: [...EASE_OUT] });
    const began = performance.now();
    try {
      await run(report);
    } catch {
      creep.current?.stop();
      if (!mounted.current) return;
      fillOpacity.set(0);
      target.jump(0);
      smooth.jump(0);
      setBusy(false);
      setPhase("idle");
      return;
    }
    report(1);
    await wait(Math.max(0, MIN_MS - (performance.now() - began)));
    if (!mounted.current) return;
    setPhase("done");
    fold(true);
  };

  const done = phase === "done";
  const text = phase === "downloading" ? "Downloading" : label;

  // Drawn twice, identically: in ink on the button, and in white on the fill.
  const content = (onFill: boolean) => (
    <m.span
      aria-hidden="true"
      className={styles.content}
      initial={false}
      animate={{ opacity: done ? 0 : 1, scale: done && !reduce ? 0.9 : 1 }}
      transition={done ? FADE : { ...FADE, delay: onFill ? 0 : 0.1 }}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={styles.icon}>
        <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
        <m.g
          initial={false}
          animate={phase === "downloading" && !reduce ? { y: [-12, 0, 3], opacity: [0, 1, 0] } : { y: 0, opacity: 1 }}
          transition={phase === "downloading" && !reduce ? DROP : FADE}
        >
          <path d="M12 3v11" />
          <path d="M7.5 9.5L12 14l4.5-4.5" />
        </m.g>
      </svg>
      <span className={styles.label}>
        <MorphText text={text} reduced={reduce} />
        {phase === "downloading" ? (
          <m.span className={styles.percent} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={FADE}>
            {percent}%
          </m.span>
        ) : null}
      </span>
    </m.span>
  );

  return (
    <DropdownPrimitive.Root>
      <div ref={wrapRef} className={[styles.wrap, className].filter(Boolean).join(" ")}>
        <m.div ref={groupRef} className={[split.group, styles.group, variant === "secondary" ? split.secondary : ""].filter(Boolean).join(" ")} style={{ width }}>
          <button
            type="button"
            className={[split.primary, styles.primary].join(" ")}
            disabled={disabled}
            aria-busy={phase === "downloading"}
            aria-label={done ? "Downloaded" : undefined}
            data-done={done ? "" : undefined}
            onClick={() => void start(onDownload)}
          >
            {content(false)}
          </button>
          {actions.length ? (
            <m.span
              className={styles.triggerSlot}
              initial={false}
              animate={{ width: busy ? 0 : size || "auto", opacity: busy ? 0 : 1 }}
              transition={reduce ? { duration: 0 } : { width: FOLD, opacity: FADE }}
            >
              <DropdownPrimitive.Trigger className={split.trigger} type="button" aria-label={`${label} more formats`} disabled={disabled || busy} tabIndex={busy ? -1 : undefined}>
                <ChevronDown className={split.chevron} size={16} strokeWidth={1.75} aria-hidden="true" />
              </DropdownPrimitive.Trigger>
            </m.span>
          ) : null}

          {/* The fill, clipped to the progress, with the white copy of the content on it. */}
          <m.span aria-hidden="true" className={styles.fill} style={{ clipPath: clip, opacity: fillOpacity }}>
            {!reduce ? (
              <m.span
                className={styles.stripes}
                initial={false}
                animate={phase === "downloading" ? { x: [0, -16], opacity: 1 } : { x: 0, opacity: 0 }}
                transition={phase === "downloading" ? { x: DRIFT, opacity: FADE } : FADE}
              />
            ) : null}
            <m.span className={styles.edgeTrack} style={{ x: edgeX }}>
              <m.span className={styles.edge} initial={false} animate={{ opacity: phase === "downloading" ? 1 : 0 }} transition={FADE} />
            </m.span>
            <span className={styles.fillContent}>{content(true)}</span>
            <AnimatePresence>
              {done ? (
                <m.svg
                  key="check"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={styles.check}
                  initial={{ scale: reduce ? 1 : 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ opacity: 0, transition: FADE }}
                  transition={reduce ? { duration: 0 } : { scale: { ...motionTokens.spring.snappy, delay: 0.15 }, opacity: { ...FADE, delay: 0.15 } }}
                >
                  <m.path d="M4.5 12.5l5 5L19.5 7" initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={reduce ? { duration: 0 } : { duration: DURATION.base, ease: [...EASE_OUT], delay: 0.2 }} />
                </m.svg>
              ) : null}
            </AnimatePresence>
          </m.span>

          {phase === "downloading" ? (
            <span role="progressbar" aria-label="Download progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className={split.srOnly} />
          ) : null}
        </m.div>
        <span aria-live="polite" className={split.srOnly}>{done ? "Downloaded" : ""}</span>
      </div>
      <DropdownPrimitive.Portal>
        <DropdownPrimitive.Content className={split.menu} sideOffset={4} align="end" collisionPadding={12} loop>
          {actions.map((action, index) => (
            <DropdownPrimitive.Item
              key={action.label}
              className={split.item}
              style={{ "--i": index } as CSSProperties}
              onSelect={() => {
                if (action.onDownload) void start(action.onDownload);
                else action.onSelect?.();
              }}
            >
              {action.icon ? <span className={split.icon} aria-hidden="true">{action.icon}</span> : null}
              {action.label}
            </DropdownPrimitive.Item>
          ))}
        </DropdownPrimitive.Content>
      </DropdownPrimitive.Portal>
    </DropdownPrimitive.Root>
  );
}

export default DownloadButton;
