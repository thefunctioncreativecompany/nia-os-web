"use client";

import { BackLink } from "@/components/nia/back-link";
import { FinalAssets, References } from "./made-on-nia-view";
import { madeOnNiaHref, type NiaProject } from "./types";

// A Made on Nia project's full gallery (Ika, 2026-12-15): View all on its page opens every final
// asset, or every reference, here; the page itself shows the first 12.
export function MadeOnNiaGallery({ project: p, part }: { project: NiaProject; part: "final-assets" | "references" }) {
  return (
    <div className="flex flex-1 flex-col gap-8 px-4 pt-10 pb-15 md:px-page">
      <BackLink href={madeOnNiaHref(p.id)} className="w-fit rounded-sm text-sm leading-[1.4] font-bold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
        ← Back to {p.title}
      </BackLink>
      <h1 className="text-h2 font-semibold tracking-tight text-foreground">{part === "final-assets" ? "Final assets" : "References"}</h1>
      {part === "final-assets" ? <FinalAssets files={p.finals} heading={false} /> : <References project={p} heading={false} />}
    </div>
  );
}
