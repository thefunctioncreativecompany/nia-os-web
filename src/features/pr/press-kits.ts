import "server-only";

import kits from "@/features/explore/press-kits.json";
import { getPress, PRESS, type PressCoverage } from "@/components/explore/press-coverage";
import { exploreItem, filmSlug, type ExploreItem } from "@/features/explore/items";
import type { PressKitRow, PressMention } from "./types";

// PR → Press kits (Ika, 2026-12-02: "Explore's press kits"): every Explore title with a press kit,
// found by its name or by an outlet that covered it, each opening the title's press kit on Explore.
// The same kits give an outlet's recent press in its organization panel. Read on the server: the
// kits are too big to send to the browser whole.

export const PRESS_KITS_PAGE = 60;

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "").replace(/^the/, "");
const yearOf = (meta: string) => Number(meta.match(/\b(19|20)\d{2}\b/)?.[0]) || null;

type Kit = { item: ExploreItem; press: PressCoverage; year: number | null };

let all: Kit[] | null = null;
function allKits(): Kit[] {
  if (all) return all;
  const keys = [...new Set([...Object.keys(PRESS), ...Object.keys(kits)])];
  all = keys.flatMap((key) => {
    const press = getPress(key);
    // A key is a title's slug or one of Explore's films (`film-<id>` as an item).
    const item = exploreItem(key) ?? exploreItem(filmSlug(key));
    if (!press || !item || press.reviews.length + press.articles.length + press.videos.length === 0) return [];
    return [{ item, press, year: yearOf(item.meta) }];
  });
  // Newest titles first.
  all.sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || a.item.title.localeCompare(b.item.title));
  return all;
}

const outletsOf = (p: PressCoverage) => [...new Set([...p.reviews, ...p.articles].map((x) => x.outlet))];
const kitHref = (item: ExploreItem) => `${item.href()}#press-kit`;

/** Every outlet named in a press kit, most often first, for the Outlet menu. */
export function pressOutlets(limit = 40): string[] {
  const count = new Map<string, number>();
  for (const k of allKits()) for (const o of outletsOf(k.press)) count.set(o, (count.get(o) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([o]) => o);
}

export function listPressKits({ q, outlet, page }: { q: string; outlet: string | null; page: number }): { rows: PressKitRow[]; total: number } {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = allKits().filter((k) => {
    const outlets = outletsOf(k.press);
    if (outlet && !outlets.includes(outlet)) return false;
    if (!words.length) return true;
    const text = `${k.item.title} ${k.item.credit} ${k.item.meta} ${outlets.join(" ")}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
  const rows = matches.slice((page - 1) * PRESS_KITS_PAGE, page * PRESS_KITS_PAGE).map(({ item, press }) => ({
    slug: item.slug,
    title: item.title,
    meta: item.meta,
    image: item.image,
    href: kitHref(item),
    reviews: press.reviews.length,
    articles: press.articles.length,
    videos: press.videos.length,
    outlets: outletsOf(press),
  }));
  return { rows, total: matches.length };
}

/** What an outlet wrote for titles on Explore, newest titles first: its name matched loosely
 * ("The Hollywood Reporter" and "Hollywood Reporter" are one). */
export function pressByOutlet(name: string, limit = 8): PressMention[] {
  const want = norm(name);
  if (want.length < 3) return [];
  const found: PressMention[] = [];
  for (const { item, press, year } of allKits()) {
    for (const [pieces, review] of [[press.reviews, true], [press.articles, false]] as const) {
      for (const p of pieces) {
        if (norm(p.outlet) !== want) continue;
        found.push({ outlet: p.outlet, title: p.title, href: p.href, about: item.title, aboutHref: kitHref(item), year, review });
        if (found.length >= limit) return found;
      }
    }
  }
  return found;
}
