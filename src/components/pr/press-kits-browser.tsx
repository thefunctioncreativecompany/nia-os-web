"use client";

import Image from "next/image";
import Link from "next/link";
import { Newspaper } from "lucide-react";

import { cn } from "@/lib/utils";
import type { PressKitRow } from "@/features/pr/types";
import { ChipMenu, ChipRow, ResultCount, SearchField } from "@/components/nia/filter-bar";
import { EmptyState } from "@/components/nia/empty-state";
import { Pager } from "@/components/pr/pager";
import { PrListHeader } from "@/components/pr/pr-categories";
import { useDebouncedSearch, useUrlFilters } from "@/components/pr/use-url-filters";

// PR → Press kits (Ika, 2026-12-02): Explore's press kits, newest titles first. Search a title or
// an outlet ("who covered it"); each row opens the title's press kit on Explore.

const ALL = "all";
const count = (n: number, one: string, many: string) => (n ? `${n} ${n === 1 ? one : many}` : null);

export function PressKitsBrowser({ q, outlet, outlets, page, pageSize, total, rows }: { q: string; outlet: string | null; outlets: string[]; page: number; pageSize: number; total: number; rows: PressKitRow[] }) {
  const { set, pending } = useUrlFilters({ q: q || undefined, outlet: outlet ?? undefined, page: page > 1 ? String(page) : undefined });
  const [search, setSearch] = useDebouncedSearch(q, (next) => set({ q: next || null }));
  const options = [{ value: ALL, label: "All" }, ...outlets.map((o) => ({ value: o, label: o }))];

  return (
    <div className="flex flex-col gap-6">
      <PrListHeader
        search={<SearchField label="Search press kits" placeholder="Film, series or outlet" value={search} onChange={(e) => setSearch(e.target.value)} />}
        filters={
          <ChipRow role="group" aria-label="Filters">
            <ChipMenu label="Outlet" value={outlet ?? ALL} defaultValue={ALL} options={options} columns={2} onChange={(v) => set({ outlet: v === ALL ? null : v })} />
            <ResultCount className={cn("ml-auto transition-opacity duration-fast", pending && "opacity-50")}>
              {total.toLocaleString()} {total === 1 ? "press kit" : "press kits"}
            </ResultCount>
          </ChipRow>
        }
      />

      {rows.length === 0 ? (
        <EmptyState icon={Newspaper} message="No press kit matches these filters." />
      ) : (
        <ul className="overflow-hidden rounded-xl border border-border">
          {rows.map((r) => (
            <li key={r.slug} className="border-t border-border first:border-t-0">
              <Link href={r.href} className="flex items-center gap-4 p-3 outline-none transition-colors duration-fast hover:bg-muted/60 focus-visible:bg-muted/60">
                <span className="relative aspect-[2/3] w-10 shrink-0 overflow-hidden rounded-md bg-muted">
                  {r.image && <Image src={r.image} alt="" fill sizes="2.5rem" className="object-cover" />}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-small font-bold text-foreground">{r.title}</span>
                  {r.meta && <span className="truncate text-micro text-muted-foreground">{r.meta}</span>}
                  <span className="truncate text-micro text-muted-foreground">{r.outlets.slice(0, 4).join(", ")}{r.outlets.length > 4 ? ` and ${r.outlets.length - 4} more` : ""}</span>
                </span>
                <span className="shrink-0 text-right text-micro text-muted-foreground max-sm:hidden">
                  {[count(r.reviews, "review", "reviews"), count(r.articles, "article", "articles"), count(r.videos, "video", "videos")].filter(Boolean).join(" · ")}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Pager page={page} pageSize={pageSize} total={total} onPage={(p) => set({ page: p > 1 ? String(p) : null }, { keepPage: true })} />
    </div>
  );
}
