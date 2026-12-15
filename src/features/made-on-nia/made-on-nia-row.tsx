"use client";

import { use } from "react";

import { ROW_MAX } from "@/lib/rows";
import { ScrollRow } from "@/components/nia/scroll-row";
import { ViewAll } from "@/components/nia/view-all";
import { ExploreCard, cardSpan } from "@/components/explore/title-card";
import { ROW_CELL, ROW_SIZES } from "@/components/explore/row-cell";
import { MADE_ON_NIA, MADE_ON_NIA_HREF, niaItem, type NiaCard } from "./types";

// Explore's Made on Nia row (Ika, 2026-12-14): above Best of 2026, the newest approved projects,
// ten at most, View all for the rest. Hidden until one is approved.
export function MadeOnNiaRow({ cards }: { cards: Promise<NiaCard[]> }) {
  const items = use(cards).map(niaItem);
  if (!items.length) return null;
  return (
    <section aria-labelledby="made-on-nia" className="mt-7 mb-5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="made-on-nia" className="text-subtitle font-semibold text-foreground">
          {MADE_ON_NIA}
        </h2>
        {items.length > ROW_MAX && <ViewAll href={MADE_ON_NIA_HREF} />}
      </div>
      <div className="mt-6">
        <ScrollRow label={MADE_ON_NIA}>
          {items.slice(0, ROW_MAX).map((item, i) => (
            <li key={item.slug} className={ROW_CELL} style={cardSpan(item)}>
              <ExploreCard item={item} href={item.href()} sizes={ROW_SIZES} first={i === 0} />
            </li>
          ))}
        </ScrollRow>
      </div>
    </section>
  );
}
