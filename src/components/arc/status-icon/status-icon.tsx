"use client";

import { useEffect, useRef } from "react";
import type { ComponentProps } from "react";
import { animate, m, useAnimationFrame, useMotionValue, useReducedMotion } from "framer-motion";
import type { AnimationPlaybackControls, Transition } from "framer-motion";
import { DURATION, EASE_OUT } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { motionTokens } from "../motion-tokens";

// beUI's Status Icon (beui.dev/micro-interactions/status-icon, MIT; supplied by Ika, 2026-11-29):
// one icon that morphs instead of swapping. Syncing spins an arc whose length breathes (a "still
// working" loop, still under reduced motion); on success, warning or error the arc coasts round to
// close the ring, the ring fills in Nia's status colour and a mark draws in. No bounce (Nia motion).

export type StatusIconStatus = "idle" | "syncing" | "success" | "warning" | "error";

const LABEL: Record<StatusIconStatus, string> = {
  idle: "Idle",
  syncing: "Saving",
  success: "Saved",
  warning: "Needs attention",
  error: "Not saved",
};

const COLOR: Record<StatusIconStatus, string> = {
  idle: "text-muted-foreground/45",
  syncing: "text-muted-foreground",
  success: "text-nia-success",
  warning: "text-warning",
  error: "text-nia-danger",
};

const ease = [...EASE_OUT] as [number, number, number, number];
const SPEED = 420; // degrees a second at full spin
const SPIN_UP: Transition = { duration: DURATION.slow, ease };
// Coasting: an ease-out quad leaves at twice its average speed, so a coast of COAST seconds over
// (speed × COAST / 2) degrees picks up exactly where the spin was and slows to rest.
const COAST = 0.42;
const COAST_EASE: Transition["ease"] = [0.5, 1, 0.89, 1];
const BREATH: Transition = { duration: 1.4, ease: [0.77, 0, 0.175, 1], repeat: Infinity, repeatType: "reverse" };
const ARC_SHORT = 0.16;
const ARC_LONG = 0.62;
const CLOSE: Transition = { type: "spring", duration: 0.5, bounce: 0 };
const FILL: Transition = { ...motionTokens.spring.snappy, delay: 0.1 };
const MARK_IN: Transition = { duration: DURATION.base, ease, delay: 0.18 };
const OPEN: Transition = { duration: DURATION.base, ease };
const OUT: Transition = { duration: DURATION.fast, ease };

export interface StatusIconProps extends Omit<ComponentProps<"span">, "children"> {
  status?: StatusIconStatus;
  /** Width and height in px. Default: 16 */
  size?: number;
  /** Hides it from screen readers when text beside it already says the status. */
  decorative?: boolean;
}

export function StatusIcon({ status = "idle", size = 16, decorative = false, className, style, ...props }: StatusIconProps) {
  const reduce = useReducedMotion() ?? false;
  const syncing = status === "syncing";
  const settled = status === "success" || status === "warning" || status === "error";

  // Angle, speed and length are driven by hand, so every change starts from where the arc really is.
  const rotate = useMotionValue(0);
  const speed = useMotionValue(0);
  const spinning = useRef(false);
  const length = useMotionValue(settled ? 1 : ARC_SHORT);
  const arcOpacity = useMotionValue(syncing || settled ? 1 : 0);
  const running = useRef<AnimationPlaybackControls[]>([]);
  const session = useRef(0);

  useAnimationFrame((_, delta) => {
    if (!spinning.current) return;
    rotate.set(rotate.get() + (speed.get() * Math.min(delta, 50)) / 1000);
  });

  useEffect(() => {
    const id = ++session.current;
    for (const controls of running.current) controls.stop();
    running.current = [];
    const run = (controls: AnimationPlaybackControls) => running.current.push(controls);

    const coast = () => {
      const velocity = spinning.current ? speed.get() : 0;
      spinning.current = false;
      speed.set(0);
      if (velocity > 0) run(animate(rotate, rotate.get() + (velocity * COAST) / 2, { duration: COAST, ease: COAST_EASE }));
    };

    if (syncing) {
      run(animate(arcOpacity, 1, OUT));
      if (reduce) return void length.set(0.3);
      speed.set(spinning.current ? speed.get() : 0);
      spinning.current = true;
      run(animate(speed, SPEED, SPIN_UP));
      run(
        animate(length, ARC_SHORT, {
          ...OPEN,
          onComplete: () => {
            if (id === session.current) run(animate(length, [ARC_SHORT, ARC_LONG], BREATH));
          },
        }),
      );
    } else if (settled) {
      run(animate(arcOpacity, 1, OUT));
      if (reduce) return void length.set(1);
      coast();
      run(animate(length, 1, { ...CLOSE, velocity: length.getVelocity() }));
    } else {
      run(animate(arcOpacity, 0, OUT));
      if (!reduce) coast();
    }
    return () => {
      for (const controls of running.current) controls.stop();
    };
  }, [syncing, settled, reduce, rotate, speed, length, arcOpacity]);

  useEffect(() => () => void (spinning.current = false), []);

  const mark = (shown: boolean) => ({
    initial: false as const,
    animate: reduce ? { opacity: shown ? 1 : 0 } : { pathLength: shown ? 1 : 0, opacity: shown ? 1 : 0 },
    transition: reduce ? OUT : shown ? MARK_IN : OUT,
  });
  // Marks are drawn in the page colour on the filled ring, so they read in light and dark.
  const ink = "var(--background)";

  return (
    <span
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : LABEL[status]}
      aria-hidden={decorative || undefined}
      data-status={status}
      className={cn("inline-grid shrink-0 place-items-center transition-colors duration-base", COLOR[status], className)}
      style={{ width: size, height: size, ...style }}
      {...props}
    >
      {/* The arc has an svg of its own and turns as a whole, round the icon's true centre. */}
      <m.svg aria-hidden="true" viewBox="0 0 24 24" fill="none" style={{ rotate }} className="col-start-1 row-start-1 size-full overflow-visible">
        <m.circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" transform="rotate(-90 12 12)" style={{ pathLength: length, opacity: arcOpacity }} />
      </m.svg>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="col-start-1 row-start-1 size-full overflow-visible">
        <m.circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="2" initial={false} animate={{ opacity: status === "idle" ? 0.9 : 0 }} transition={OUT} />
        <m.circle
          cx="12"
          cy="12"
          r="10.5"
          fill="currentColor"
          initial={false}
          animate={reduce ? { opacity: settled ? 1 : 0 } : { opacity: settled ? 1 : 0, scale: settled ? 1 : 0.6 }}
          transition={settled ? (reduce ? OUT : FILL) : OUT}
        />
        <m.path d="M7.8 12.3l2.8 2.8 5.6-5.8" stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" {...mark(status === "success")} />
        <m.path d="M12 7.4v5.2" stroke={ink} strokeWidth="2.2" strokeLinecap="round" {...mark(status === "warning")} />
        <m.path d="M12 16.3v.01" stroke={ink} strokeWidth="2.6" strokeLinecap="round" {...mark(status === "warning")} />
        <m.path d="M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6" stroke={ink} strokeWidth="2.2" strokeLinecap="round" {...mark(status === "error")} />
      </svg>
    </span>
  );
}

export default StatusIcon;
