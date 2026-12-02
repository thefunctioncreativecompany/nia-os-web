"use client";

import { ExternalLink, Newspaper } from "lucide-react";

import { cn } from "@/lib/utils";
import { LEAD_KIND, LEAD_STATUS } from "@/features/pr/labels";
import type { LeadKind, LeadRow } from "@/features/pr/types";
import { ChipMenu, ChipRow, ResultCount, SearchField } from "@/components/nia/filter-bar";
import { EmptyState } from "@/components/nia/empty-state";
import { NotYet } from "@/components/nia/not-yet";
import { useDebouncedSearch, useUrlFilters } from "@/components/pr/use-url-filters";
import { LinkedText } from "@/components/pr/linked-text";
import { PrListHeader } from "@/components/pr/pr-categories";

// PR → Story leads (under More): what publicists are offering (interviews, releases, screeners,
// trailers) and calls for talent. Turning one into an opportunity opens with the pipeline (step P3).

const KINDS = [{ value: "all", label: "All" }, ...Object.entries(LEAD_KIND).map(([value, label]) => ({ value, label }))];

export function LeadsList({ q, kind, rows }: { q: string; kind: LeadKind | null; rows: LeadRow[] }) {
  const { set, pending } = useUrlFilters({ q: q || undefined, kind: kind ?? undefined });
  const [search, setSearch] = useDebouncedSearch(q, (next) => set({ q: next || null }));

  return (
    <div className="flex flex-col gap-6">
      <PrListHeader
        search={<SearchField label="Search story leads" placeholder="Film, album, award or publicist" value={search} onChange={(e) => setSearch(e.target.value)} />}
        filters={
        <ChipRow role="group" aria-label="Filters">
          <ChipMenu label="Kind" value={kind ?? "all"} defaultValue="all" options={KINDS} onChange={(v) => set({ kind: v === "all" ? null : v })} />
          <ResultCount className={cn("ml-auto transition-opacity duration-fast", pending && "opacity-50")}>
            {rows.length} {rows.length === 1 ? "lead" : "leads"}
          </ResultCount>
        </ChipRow>
        }
      />
      <NotYet className="-mt-3">Adding a lead to the pipeline opens in step P3.</NotYet>

      {rows.length === 0 ? (
        <EmptyState icon={Newspaper} message={q || kind ? "No lead matches these filters." : "No story leads yet."} />
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-3">
          {rows.map((l) => (
            <li key={l.id} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
              <span className="flex flex-wrap items-center gap-1.5 text-micro font-semibold text-muted-foreground">
                <span className="rounded-sm border border-border bg-nia-panel px-1.5 py-0.5">{LEAD_KIND[l.kind]}</span>
                <span>{l.dateText ?? (l.date ? new Date(`${l.date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : LEAD_STATUS[l.status])}</span>
              </span>
              <h3 className="text-sm font-bold text-foreground">{l.title}</h3>
              {l.summary && <p className="line-clamp-3 text-small text-muted-foreground"><LinkedText text={l.summary} /></p>}
              <div className="mt-auto flex items-end justify-between gap-3 pt-1">
                {l.contactText && <p className="min-w-0 break-words text-micro text-muted-foreground"><LinkedText text={l.contactText} /></p>}
                {l.materialsUrl && (
                  <a href={l.materialsUrl} target="_blank" rel="noreferrer" aria-label={`Materials for ${l.title}`} className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
                    <ExternalLink aria-hidden className="size-4" />
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
