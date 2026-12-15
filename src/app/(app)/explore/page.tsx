import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { ExploreLibrary } from "@/components/explore/explore-library";
import { newSeed, pick, seedFor, shuffled } from "@/lib/shuffle";
import { recentPool } from "@/features/explore/recent";
import { loadTopTen } from "@/features/explore/top-server";
import { studioRows } from "@/features/explore/studios";
import { festivalRows } from "@/features/explore/festivals";
import { featuredPeople } from "@/features/explore/people-index";
import { ROW_MAX } from "@/lib/rows";
import { seasonOf } from "@/features/explore/made-in-africa";
import { ITEMS, genreRows } from "@/features/explore/search-data";
import { listMadeOnNia } from "@/features/made-on-nia/data";

export const metadata: Metadata = {
  title: "Explore · Nia OS",
};

// The Explore tab. People without early access see the coming-soon screen instead (layout.tsx).
// Its rows come in a new order on each visit (Ika, 2026-10-22).
// The order is picked per request, inside a boundary so the rest of the page isn't held up.
export default function Page() {
  return (
    <Suspense fallback={null}>
      <Shuffled />
    </Suspense>
  );
}

async function Shuffled() {
  await connection();
  // The Top 10 is read without waiting: only its own section waits for it.
  const seed = newSeed();
  // Each visit shows a different ten studios, people and festivals (Ika, 2026-11-19), like the rows.
  return <ExploreLibrary seed={seed} top={loadTopTen()} madeOnNia={listMadeOnNia()} recent={pick(recentPool(ROW_MAX), seedFor(seed, "recent"), ROW_MAX)} studios={shuffled(studioRows(), seedFor(seed, "studios"))} people={shuffled(featuredPeople(3), seedFor(seed, "people")).slice(0, ROW_MAX)} festivals={shuffled(festivalRows(), seedFor(seed, "festivals")).slice(0, ROW_MAX)} genres={genreRows()} inSeason={seasonOf(new Date().toISOString().slice(0, 10)).inSeason} searchCount={ITEMS.length} />;
}
