"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

// A panel docked on the right of the page on computers (A/B, Ika 2026-11-14: "a right panel open
// for artifacts/documents/template preview", after Claude's artifacts panel; used by template and
// project previews). The page beside it leaves room (`lg:in-data-[preview-panel=open]:pr-(--preview-panel-w)`
// on its wrapper), so the list stays in reach and another item swaps in. Escape closes it; Expand
// fills the page below the top bar. Phones and tablets keep their own pop-up or page.
// Its left edge drags, like Claude's panel (Ika, 2026-12-02, PE2): wider or narrower (remembered on
// this computer; double-click for the usual width), and most of the way right closes it. Arrow keys
// on the edge do the same in steps.

const WIDTH_KEY = "nia:panel-width";
const MIN_REM = 22;
/** Dragged narrower than this, the panel closes on release. */
const CLOSE_REM = 14;
const STEP_REM = 2;
const rem = () => Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
const maxRem = () => (window.innerWidth * 0.8) / rem();

/** Sets the panel's width for the panel and the page beside it (which leaves room for it). */
function applyWidth(value: number | null) {
  const root = document.documentElement.style;
  if (value === null) root.removeProperty("--preview-panel-w");
  else root.setProperty("--preview-panel-w", `min(${value.toFixed(2)}rem, 80vw)`);
}
export function SidePanel({
  label,
  onClose,
  tools,
  onKeyDown,
  children,
}: {
  label: string;
  onClose: () => void;
  tools?: React.ReactNode;
  onKeyDown?: (e: React.KeyboardEvent) => void;
  children: React.ReactNode;
}) {
  const [wide, setWide] = useState(false);
  const [drag, setDrag] = useState<"off" | "on" | "closing">("off");
  const panel = useRef<HTMLElement>(null);
  const width = useRef<number | null>(null);
  /** The width in rem, for screen readers on the edge. */
  const [shown, setShown] = useState<number | null>(null);

  // The width chosen last time on this computer.
  useEffect(() => {
    const saved = Number.parseFloat(localStorage.getItem(WIDTH_KEY) ?? "");
    if (saved >= MIN_REM) {
      width.current = saved;
      applyWidth(saved);
    }
  }, []);

  const resize = (next: number) => {
    width.current = Math.min(maxRem(), Math.max(MIN_REM, next));
    applyWidth(width.current);
    setShown(width.current);
  };
  const save = () => width.current !== null && localStorage.setItem(WIDTH_KEY, String(width.current));
  const current = () => width.current ?? (panel.current?.getBoundingClientRect().width ?? 0) / rem();

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    document.body.style.userSelect = "none";
    setDrag("on");
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drag === "off") return;
    const next = (window.innerWidth - e.clientX) / rem();
    if (next < CLOSE_REM) return setDrag("closing");
    setDrag("on");
    resize(next);
  };
  const onPointerUp = () => {
    if (drag === "off") return;
    document.body.style.userSelect = "";
    const closing = drag === "closing";
    setDrag("off");
    if (closing) onClose();
    else save();
  };
  const onEdgeKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    e.stopPropagation();
    resize(current() + (e.key === "ArrowLeft" ? STEP_REM : -STEP_REM));
    save();
  };
  const reset = () => {
    width.current = null;
    applyWidth(null);
    setShown(null);
    localStorage.removeItem(WIDTH_KEY);
  };

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.previewPanel = "open";
    panel.current?.focus({ preventScroll: true });
    const onEscape = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onEscape);
    return () => {
      delete root.dataset.previewPanel;
      window.removeEventListener("keydown", onEscape);
    };
  }, [onClose]);

  return (
    <aside
      ref={panel}
      tabIndex={-1}
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn(
        "fixed top-(--nav-h) right-0 bottom-0 z-30 flex flex-col border-l border-border bg-background outline-none",
        "animate-in duration-base ease-out fade-in-0 slide-in-from-right-10 motion-reduce:animate-none",
        wide ? "left-0" : "w-(--preview-panel-w)",
        drag === "closing" && "opacity-50 transition-opacity duration-fast",
      )}
    >
      {!wide && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize panel. Drag right to close"
          aria-valuemin={MIN_REM}
          aria-valuenow={shown === null ? undefined : Math.round(shown)}
          tabIndex={0}
          title="Drag to resize · double-click for the usual width"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onDoubleClick={reset}
          onKeyDown={onEdgeKey}
          className="group absolute inset-y-0 -left-1.5 z-10 hidden w-3 cursor-col-resize touch-none items-center justify-center outline-none lg:flex"
        >
          <span
            aria-hidden
            className={cn(
              "h-10 w-1 rounded-full bg-border transition-colors duration-fast group-hover:bg-muted-foreground group-focus-visible:bg-nia-blue",
              drag !== "off" && "bg-nia-blue group-hover:bg-nia-blue",
            )}
          />
        </div>
      )}
      <div className="flex items-center gap-1 border-b border-border px-3.5 py-3">
        <Button variant="ghost" size="icon-sm" onClick={() => setWide((w) => !w)} aria-label={wide ? "Shrink" : "Expand"}>
          {wide ? <Minimize2 /> : <Maximize2 />}
        </Button>
        {tools && <span aria-hidden className="mx-1.5 h-4.5 w-px bg-border" />}
        {tools}
        <div className="flex-1" />
        <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={onClose}>
          <X />
        </Button>
      </div>
      {children}
    </aside>
  );
}

// Previous / next within the list the panel was opened from.
export function PrevNext<T extends { name: string }>({ prev, next, onNavigate }: { prev: T | null; next: T | null; onNavigate: (item: T) => void }) {
  return (
    <>
      <Button variant="ghost" size="icon-sm" disabled={!prev} onClick={() => prev && onNavigate(prev)} aria-label={prev ? `Previous: ${prev.name}` : "Previous"}>
        <ChevronLeft />
      </Button>
      <Button variant="ghost" size="icon-sm" disabled={!next} onClick={() => next && onNavigate(next)} aria-label={next ? `Next: ${next.name}` : "Next"}>
        <ChevronRight />
      </Button>
    </>
  );
}
