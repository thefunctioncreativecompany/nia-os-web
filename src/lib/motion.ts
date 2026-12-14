// Motion tokens for animations written in code (Framer Motion), matching the
// duration-fast / -base / -slow utilities in globals.css. Seconds, as Motion expects.
// How to choose (beUI motion guide, Ika 2026-12-14): the more often something happens, the
// quicker it is; ease-out when something enters, ease-in-out when something already on screen
// moves, linear for progress, springs for presses and gestures; under reduced motion keep the
// fades and colour changes and drop travel, scale and overshoot.
export const DURATION = {
  fast: 0.15, // taps, hovers
  base: 0.25, // panels, modals
  slow: 0.4, // page changes
} as const;

// Ease-out for things entering the screen.
export const EASE_OUT = [0, 0, 0.2, 1] as const;

// Ease-in-out for things already on screen moving between places.
export const EASE_IN_OUT = [0.4, 0, 0.2, 1] as const;

// Press feedback: quick and weighted, never bouncing back past where it started.
export const SPRING_PRESS = { type: "spring", visualDuration: DURATION.fast, bounce: 0 } as const;

// Shared surfaces and indicators that slide or change shape (a selected tab's highlight).
export const SPRING_LAYOUT = { type: "spring", visualDuration: DURATION.base, bounce: 0 } as const;

// What a pressable surface does while it's held. One amount everywhere, so every press feels
// the same. Use as `whileTap={reduce ? undefined : PRESS}`.
export const PRESS = { scale: 0.97, transition: SPRING_PRESS } as const;
