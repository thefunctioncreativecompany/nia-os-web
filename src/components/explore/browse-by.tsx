"use client";

import { useId, useState } from "react";
import Link from "next/link";

import { ViewAll } from "@/components/nia/view-all";
import { PersonTile, type RowPerson } from "@/components/nia/cast-crew-row";
import { ScrollRow, TEN_ACROSS } from "@/components/nia/scroll-row";
import { SettleImage } from "@/components/nia/settle-image";
import type { StudioRow } from "@/features/explore/studios";
import type { FestivalRow } from "@/features/explore/festivals";
import type { GenreRow } from "@/features/explore/search-data";
import { ROW_MAX } from "@/lib/rows";
import { servedSized } from "@/lib/served-sized";
import { sentenceCase } from "@/lib/sentence-case";
import { cn } from "@/lib/utils";
import { LogoPlate, StudioLogos } from "./studio-strip";
import { festivalHref } from "./festival-all";

// Browse by (2026-11-28, Ika): By studio, By cast & crew and By festival, three rows that sat
// between Top 10 and the categories, become one row with a switch (Studio · People · Festival ·
// Genre), below the categories. Genre is new: the ten genres with the most titles, each opening
// Explore filtered to it (`?genre=`). A kind with nothing in it isn't offered. Studio, People and
// Genre have View all pages (every genre: /explore/genres, 2026-11-28).

type Kind = "studio" | "people" | "festival" | "genre";
const LABELS: Record<Kind, string> = { studio: "Studio", people: "People", festival: "Festival", genre: "Genre" };
const CELL = cn("w-[22%] flex-none snap-start sm:w-[15%] md:w-[11%]", TEN_ACROSS);

export function BrowseBy({ studios, people, festivals, genres }: { studios: StudioRow[]; people: RowPerson[]; festivals: FestivalRow[]; genres: GenreRow[] }) {
  const kinds = (["studio", "people", "festival", "genre"] as const).filter((k) =>
    k === "studio" ? studios.length : k === "people" ? people.length : k === "festival" ? festivals.length : genres.length,
  );
  const [kind, setKind] = useState<Kind>(kinds[0] ?? "studio");
  const id = useId();
  if (!kinds.length) return null;

  const viewAll =
    kind === "studio" && studios.length > ROW_MAX ? "/explore/studios" : kind === "people" ? "/explore/people" : kind === "genre" && genres.length > ROW_MAX ? GENRES_HREF : null;

  return (
    <section aria-labelledby={`${id}-title`} className="mt-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <h2 id={`${id}-title`} className="text-subtitle font-semibold text-foreground">
            Browse by
          </h2>
          {/* The switch has the look of Explore all's Canvas / Timeline switch (explore-all-views.tsx). */}
          <div role="tablist" aria-labelledby={`${id}-title`} className="flex items-center gap-1 rounded-full bg-card p-1 shadow-card">
            {kinds.map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                id={`${id}-${k}`}
                aria-selected={k === kind}
                aria-controls={`${id}-panel`}
                tabIndex={k === kind ? 0 : -1}
                onClick={() => setKind(k)}
                onKeyDown={(e) => {
                  const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                  if (!step) return;
                  e.preventDefault();
                  const next = kinds[(kinds.indexOf(k) + step + kinds.length) % kinds.length];
                  setKind(next);
                  document.getElementById(`${id}-${next}`)?.focus();
                }}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-sm leading-[1.4] font-bold outline-none transition-colors duration-fast focus-visible:ring-3 focus-visible:ring-ring/50",
                  k === kind ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {LABELS[k]}
              </button>
            ))}
          </div>
        </div>
        {viewAll && <ViewAll href={viewAll} />}
      </div>

      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${kind}`} className="mt-6">
        {kind === "studio" && <StudioLogos rows={studios.slice(0, ROW_MAX)} />}
        {kind === "people" && (
          <ScrollRow label="Cast and crew">
            {people.map((p) => (
              <li key={p.key} className={cn("w-28 flex-none snap-start sm:w-32", TEN_ACROSS)}>
                <PersonTile person={p} fill />
              </li>
            ))}
          </ScrollRow>
        )}
        {kind === "festival" && (
          <ScrollRow label="Festivals">
            {festivals.map((f) => (
              <li key={f.id} className={CELL}>
                <LogoPlate href={festivalHref(f.id)} name={f.name} logo={f.logo} count={f.slugs.length} />
              </li>
            ))}
          </ScrollRow>
        )}
        {kind === "genre" && (
          <ScrollRow label="Genres">
            {genres.slice(0, ROW_MAX).map((g) => (
              <li key={g.genre} className={cn("w-28 flex-none snap-start sm:w-32", TEN_ACROSS)}>
                <GenreCard row={g} />
              </li>
            ))}
          </ScrollRow>
        )}
      </div>
    </section>
  );
}

/** Every genre on Explore (Browse by's Genre View all). */
export const GENRES_HREF = "/explore/genres";

/** A genre: a poster from one of its titles, its name and how many titles it has. Opens Explore
 * filtered to it. */
export function GenreCard({ row: g }: { row: GenreRow }) {
  const name = sentenceCase(g.genre);
  return (
    <Link
      href={`/explore?genre=${encodeURIComponent(g.genre)}`}
      aria-label={`${name}, ${g.count} ${g.count === 1 ? "title" : "titles"}`}
      className="group flex w-full flex-col gap-2 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span className="relative block aspect-[268/373] overflow-hidden rounded-lg bg-muted transition-[transform,box-shadow] duration-lift ease-glide group-hover:-translate-y-1 group-hover:shadow-card-hover group-focus-visible:-translate-y-1 motion-reduce:translate-y-0!">
        <SettleImage glide src={g.image} unoptimized={servedSized(g.image)} alt="" fill sizes="(min-width: 64rem) 10vw, 8rem" className="object-cover" />
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="truncate text-sm leading-snug font-semibold text-foreground">{name}</span>
        <span className="text-small leading-snug text-muted-foreground">
          {g.count} {g.count === 1 ? "title" : "titles"}
        </span>
      </span>
    </Link>
  );
}
