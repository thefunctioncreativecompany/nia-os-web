"use client";

import { useEffect, useRef, useState } from "react";

import { StatusIcon, type StatusIconStatus } from "@/components/arc/status-icon/status-icon";
import { DURATION } from "@/lib/motion";
import { cn } from "@/lib/utils";

export type SaveState = "saving" | "saved" | "failed";

const TEXT: Record<SaveState, string> = {
  saving: "Saving…",
  saved: "All changes saved",
  failed: "Not saved",
};

// "All changes saved" beside a document's title (Figma: Call Sheet editor), with beUI's Status
// Icon (Ika, 2026-11-29): a spinning arc while a change saves, closing into a filled tick once it
// has, or a cross when it couldn't. Pass `state` where the saving is known; otherwise it reads saved.
// `savedAt` replays the tick each time a save lands.
export function SavedIndicator({
  savedAt,
  state = "saved",
  className,
}: {
  savedAt?: number | string;
  state?: SaveState;
  className?: string;
}) {
  const status: StatusIconStatus = state === "saving" ? "syncing" : state === "failed" ? "error" : "success";
  // A new save that lands while it already reads saved closes the ring and draws the tick again.
  const [replay, setReplay] = useState(false);
  const last = useRef({ savedAt, state });
  useEffect(() => {
    const before = last.current;
    last.current = { savedAt, state };
    // Coming from Saving, the icon already morphs into the tick; replay only saved → saved.
    if (before.savedAt === savedAt || before.state !== "saved" || state !== "saved") return;
    // The tick fades for a moment, then the fill pops back and the tick draws in.
    setReplay(true);
    const timer = setTimeout(() => setReplay(false), DURATION.fast * 1000);
    return () => {
      clearTimeout(timer);
      setReplay(false);
    };
  }, [savedAt, state]);

  return (
    <p
      role="status"
      className={cn(
        "flex items-center gap-1.5 text-small leading-normal font-medium whitespace-nowrap text-muted-foreground",
        state === "failed" && "text-nia-danger",
        className,
      )}
    >
      <StatusIcon decorative size={14} status={replay ? "idle" : status} />
      {TEXT[state]}
    </p>
  );
}
