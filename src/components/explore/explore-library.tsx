"use client";
import { ViewAll } from "@/components/nia/view-all";

import { Suspense, useSyncExternalStore } from "react";

import { Skeleton } from "@/components/ui/skeleton";

import { BEST_OF_2026, BEST_OF_2026_HREF, BEST_OF_2026_MIN, LIBRARY_HREF, bestOf2026 } from "@/features/explore/made-in-africa";
import type { GenreRow } from "@/features/explore/search-data";
import { CategorySections } from "./explore-categories";
import { CategoryStrip } from "./category-strip";
import type { StudioRow } from "@/features/explore/studios";
import { BrowseBy } from "./browse-by";
import { rememberedView } from "./explore-all-views";
import type { FestivalRow } from "@/features/explore/festivals";
import { TopTen } from "./top-ten";
import { ExploreSearch } from "./explore-search";
import { exploreItem } from "@/features/explore/items";
import { TrailerCell } from "./trailer-cell";
import type { RowPerson } from "@/components/nia/cast-crew-row";
import { ScrollRow } from "@/components/nia/scroll-row";
import { MadeOnNiaRow } from "@/features/made-on-nia/made-on-nia-row";
import type { NiaCard } from "@/features/made-on-nia/types";

// Explore, the library: Ika's Claude Design "ExploreLibrary" as designed (layout, motion, images),
// in the platform's font, colours, buttons and sentence case. Drawn from explore-data.ts. The
// rows under By category come in a new order on each visit (`seed`, Ika 2026-10-22).
// Recently added is back under Top 10 as a row like the others (Ika, 2026-11-21).
// Order (2026-11-28, Ika): Best of 2026, Top 10, Recently added, then the categories, then one
// Browse by row (studio, people, festival, genre) in place of three; the page is titled Explore,
// with Explore all (canvas or timeline) as a grey button beside the title.
const noSubscribe = () => () => {};
export function ExploreLibrary({ seed, top, madeOnNia, recent = [], studios, people = [], festivals = [], genres = [], inSeason = [], searchCount }: { seed: number; top: Promise<string[]>; madeOnNia?: Promise<NiaCard[]>; recent?: string[]; studios: StudioRow[]; people?: RowPerson[]; festivals?: FestivalRow[]; genres?: GenreRow[]; inSeason?: string[]; searchCount: number }) {
  // Explore all opens the view this person last chose (the canvas or the timeline), as the round
  // button in the corner does (explore-all-button.tsx).
  const allHref = useSyncExternalStore(noSubscribe, rememberedView, () => LIBRARY_HREF);
  return (
    <div className="flex w-full flex-col px-4 pt-10 pb-24 md:px-page lg:pt-12.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-h2 font-semibold tracking-tight text-foreground">Explore</h1>
        <ViewAll href={allHref}>Explore all</ViewAll>
      </div>

      {/* Search and production-detail filters (Ika, 2026-11-19); results take the rows' place. */}
      <ExploreSearch count={searchCount}>
      {/* Made on Nia leads, above Best of 2026 (Ika, 2026-12-14): projects teams made on Nia,
          approved by Nia staff. Hidden until one is approved; nothing waits for it. */}
      {madeOnNia && (
        <Suspense fallback={null}>
          <MadeOnNiaRow cards={madeOnNia} />
        </Suspense>
      )}
      {/* Best of 2026 leads, above Top 10 (Ika, 2026-11-15), once enough of its twenty are here;
          it isn't repeated under By category. */}
      {bestOf2026.length >= BEST_OF_2026_MIN && (
        <section aria-labelledby="best-of-2026" className="mt-7">
          <div className="flex items-center justify-between gap-3">
            <h2 id="best-of-2026" className="text-subtitle font-semibold text-foreground">
              {BEST_OF_2026.name}
            </h2>
            <ViewAll href={BEST_OF_2026_HREF} />
          </div>
          <div className="mt-6">
            <CategoryStrip category="best-of-2026" seed={seed} />
          </div>
        </section>
      )}

      {/* Top 10, then what's new (Ika, 2026-11-08). Headings carry no count or explaining
          line (Ika, 2026-10-30). */}
      <section aria-labelledby="top-ten" className="mt-12">
        <h2 id="top-ten" className="text-subtitle font-semibold text-foreground">
          Top 10 on Explore
        </h2>
        <div className="mt-6">
          <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
            <TopTen top={top} />
          </Suspense>
        </div>
      </section>

      {/* Recently added, just under Top 10 (Ika, 2026-11-21): ten of the newest week's additions,
          newest first, a different ten on each visit; View all has everything, newest first. */}
      {recent.length > 0 && (
        <section aria-labelledby="recently-added" className="mt-12">
          <div className="flex items-center justify-between gap-3">
            <h2 id="recently-added" className="text-subtitle font-semibold text-foreground">
              Recently added
            </h2>
            <ViewAll href="/explore/recent" />
          </div>
          <div className="mt-6">
            <ScrollRow label="Recently added">
              {recent.flatMap((slug) => {
                const item = exploreItem(slug);
                return item ? [<TrailerCell key={slug} item={item} />] : [];
              })}
            </ScrollRow>
          </div>
        </section>
      )}

      {/* Every category under a heading that shows or hides it (Ika, 2026-10-29), right after
          what's new (2026-11-28). */}
      <CategorySections seed={seed} inSeason={inSeason} />

      {/* Studios, people, festivals and genres in one row with a switch (2026-11-28). */}
      <BrowseBy studios={studios} people={people} festivals={festivals} genres={genres} />
      </ExploreSearch>
    </div>
  );
}
