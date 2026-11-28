"use client";

import { BackLink } from "@/components/nia/back-link";
import { exploreHome } from "@/features/explore/paths";
import type { GenreRow } from "@/features/explore/search-data";
import { GenreCard } from "./browse-by";

// Genres, View all (Ika, 2026-11-28): every genre on Explore, the ones with the most titles first,
// film and series genres beside creator ones (Fashion film, Branded content). A tile opens Explore
// filtered to that genre.
export function GenresAll({ rows }: { rows: GenreRow[] }) {
  return (
    <div className="flex w-full flex-col px-4 pt-10 pb-24 md:px-page lg:pt-12.5">
      <BackLink
        href={exploreHome()}
        className="w-fit rounded-sm text-sm leading-[1.4] font-bold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        ← Back to Explore
      </BackLink>
      <h1 className="mt-8 text-h2 font-semibold tracking-tight text-foreground">Genres</h1>
      <ul className="mt-10 grid grid-cols-3 gap-x-4 gap-y-8 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 xl:grid-cols-8">
        {rows.map((g) => (
          <li key={g.genre}>
            <GenreCard row={g} />
          </li>
        ))}
      </ul>
    </div>
  );
}
