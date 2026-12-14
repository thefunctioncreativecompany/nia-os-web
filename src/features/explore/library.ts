// Explore's whole library (Ika, 2026-10-21), for the Explore all canvas: every title on the
// platform, each once. Today that's Explore's films (explore-data.ts), the Made in Africa list and
// creators' films (creators.ts);
// user-generated projects join here later as another `kind`. Where a title is in both, the Made in
// Africa one wins, since it has a page of its own.
import { FILMS, grainFor } from "@/components/explore/explore-data";
import { creatorFilms, creatorHref, creatorImage, leadCredit } from "./creators";
import { addedOn, allEntries, metaLine, titleCover, titleHref } from "./made-in-africa";

export type LibraryItem = {
  key: string;
  /** Its id across Explore (items.ts): what its hover trailer is looked up by. */
  slug: string;
  title: string;
  /** Who made it, or what it is ("TV Series · 2020 · South Africa"). */
  credit: string;
  image: string | null;
  /** The stand-in gradient when there's no picture. */
  grain: string;
  /** A creator film's true shape (width ÷ height); its tile on the canvas takes this shape. */
  aspect?: number;
  /** A title page to go to, or one of Explore's films to preview in its pop-up. */
  open: { kind: "page"; href: string } | { kind: "film"; filmId: string };
  /** The day it joined Explore (YYYY-MM-DD): the canvas marks the last week's as new. */
  added?: string;
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

const fromList: LibraryItem[] = allEntries.map((e) => ({
  key: `t:${e.title.slug}`,
  slug: e.title.slug,
  title: e.title.title,
  credit: e.title.credit ?? metaLine(e.title),
  ...titleCover(e.title.slug),
  grain: e.grain,
  added: addedOn(e.title.slug),
  open: { kind: "page", href: titleHref(e.title.slug, "library") },
}));
const listed = new Set(allEntries.map((e) => norm(e.title.title)));

const fromFilms: LibraryItem[] = FILMS.filter((f) => !listed.has(norm(f.title))).map((f) => ({
  key: `f:${f.id}`,
  slug: `film-${f.id}`,
  title: f.title,
  credit: f.director,
  image: f.posterUrl ?? f.stillUrl ?? null,
  grain: grainFor(f.id),
  open: { kind: "film", filmId: f.id },
}));

const fromCreators: LibraryItem[] = creatorFilms.map((f, i) => ({
  key: `c:${f.code}`,
  slug: f.slug,
  title: f.title,
  credit: leadCredit(f),
  image: creatorImage(f),
  grain: ["grain-2", "grain-5", "grain-8", "grain-11"][i % 4],
  aspect: f.aspect,
  added: f.added,
  open: { kind: "page", href: creatorHref(f, "library") },
}));

// Explore's own films, then the list in its curated order, with creators' films dealt in among
// them so the canvas never reads as only one kind of work.
const titles = [...fromFilms, ...fromList];
const every = Math.max(1, Math.floor(titles.length / (fromCreators.length + 1)));
export const LIBRARY: LibraryItem[] = titles.flatMap((t, i) => {
  const creator = (i + 1) % every === 0 ? fromCreators[(i + 1) / every - 1] : undefined;
  return creator ? [t, creator] : [t];
});
