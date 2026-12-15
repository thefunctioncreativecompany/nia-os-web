"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { downloadAll } from "./zip";
import type { GalleryFile } from "./types";

// Download all as one zip, or Download N selected once some are picked (Ika, 2026-12-14). The bar
// fills the button as the files come in. Used by the gallery link and the Final assets tab.
export function ZipDownloadButton({
  title,
  files,
  selected = 0,
  onDone,
  variant = "default",
  size,
}: {
  /** The zip's name. */
  title: string;
  /** What goes in: the picked files, or everything. */
  files: GalleryFile[];
  /** How many are picked (0: none, so the label says Download all). */
  selected?: number;
  onDone?: () => void;
  /** Blue on the gallery link, grey where the screen has another main action. */
  variant?: "default" | "secondary";
  size?: "compact";
}) {
  // 0 to 1 while downloading; null otherwise.
  const [progress, setProgress] = useState<number | null>(null);

  const run = async () => {
    setProgress(0);
    try {
      await downloadAll(title, files, setProgress);
      onDone?.();
    } catch {
      toast.error("Couldn't download everything. Try again, or download them one by one.");
    } finally {
      setProgress(null);
    }
  };

  return (
    <Button type="button" variant={variant} size={size} onClick={() => void run()} disabled={progress !== null || files.length === 0} aria-busy={progress !== null} className="relative overflow-hidden disabled:opacity-100">
      {progress !== null && (
        <span
          aria-hidden
          className={cn("absolute inset-y-0 left-0 transition-[width] duration-base ease-out motion-reduce:transition-none", variant === "default" ? "bg-white/25" : "bg-foreground/10")}
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      )}
      <span className="relative flex items-center gap-2" role={progress !== null ? "status" : undefined}>
        <Download />
        {progress !== null ? `Preparing ${Math.round(progress * 100)}%` : selected ? `Download ${selected} selected` : "Download all"}
      </span>
    </Button>
  );
}
