"use client";

import Link from "next/link";
import { CalendarDays, ChevronDown, ExternalLink } from "lucide-react";

import { cn } from "@/lib/utils";
import { dayRange, DISCLOSURE, EVENT_CATEGORY, monthLabel, RSVP_STATUS } from "@/features/pr/labels";
import type { EventCategory, EventRow } from "@/features/pr/types";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChipMenu, ChipRow, ResultCount, SearchField } from "@/components/nia/filter-bar";
import { EmptyState } from "@/components/nia/empty-state";
import { Pager } from "@/components/pr/pager";
import { LinkedText } from "@/components/pr/linked-text";
import { PrListHeader } from "@/components/pr/pr-categories";
import { useDebouncedSearch, useUrlFilters } from "@/components/pr/use-url-filters";

// PR → Events: what's coming up (or what happened, for "who handled it last year"),
// by month. An umbrella such as Miami Art Week is one row; its own events open inside it. A venue
// shared only on RSVP or approval shows as that, never as an address.

const WHEN = [
  { value: "upcoming", label: "Upcoming" },
  { value: "past", label: "Past" },
  { value: "all", label: "All" },
];
const CATEGORIES = [{ value: "all", label: "All" }, ...Object.entries(EVENT_CATEGORY).map(([value, label]) => ({ value, label }))];

type Props = {
  q: string;
  when: "upcoming" | "past" | "all";
  category: EventCategory | null;
  page: number;
  pageSize: number;
  total: number;
  rows: EventRow[];
  within: { id: string; name: string } | null;
};

export function EventsBrowser({ q, when, category, page, pageSize, total, rows, within }: Props) {
  const current = { q: q || undefined, when: when === "upcoming" ? undefined : when, category: category ?? undefined, within: within?.id, page: page > 1 ? String(page) : undefined };
  const { set, pending } = useUrlFilters(current);
  const [search, setSearch] = useDebouncedSearch(q, (next) => set({ q: next || null }));

  const months: { month: string; events: EventRow[] }[] = [];
  for (const e of rows) {
    const month = e.startsOn ? monthLabel(e.startsOn) : "Date to come";
    const last = months.at(-1);
    if (last?.month === month) last.events.push(e);
    else months.push({ month, events: [e] });
  }

  return (
    <div className="flex flex-col gap-6">
      {within && (
        <Link href="/pr/events" className="-mb-2 self-start text-small font-semibold text-muted-foreground hover:text-foreground">
          ← All events
        </Link>
      )}
      <PrListHeader
        search={<SearchField label="Search events" placeholder={within ? `Search ${within.name}` : "Event, award, festival or show"} value={search} onChange={(e) => setSearch(e.target.value)} />}
        filters={
        <ChipRow role="group" aria-label="Filters">
          <ChipMenu label="When" value={when} defaultValue="upcoming" options={WHEN} onChange={(v) => set({ when: v === "upcoming" ? null : v })} />
          <ChipMenu label="Category" value={category ?? "all"} defaultValue="all" options={CATEGORIES} columns={2} onChange={(v) => set({ category: v === "all" ? null : v })} />
          <ResultCount className={cn("ml-auto transition-opacity duration-fast", pending && "opacity-50")}>
            {total.toLocaleString()} {total === 1 ? "event" : "events"}
            {within ? ` in ${within.name}` : ""}
          </ResultCount>
        </ChipRow>
        }
      />

      {rows.length === 0 ? (
        <EmptyState icon={CalendarDays} message={q || category ? "No event matches these filters." : "No events here yet."} />
      ) : (
        months.map(({ month, events }) => (
          <section key={month} aria-label={month} className="flex flex-col gap-3">
            <h2 className="text-subtitle font-semibold text-foreground">{month}</h2>
            <ul className="overflow-hidden rounded-xl border border-border">
              {events.map((e) => (
                <EventItem key={e.id} event={e} />
              ))}
            </ul>
          </section>
        ))
      )}

      <Pager page={page} pageSize={pageSize} total={total} onPage={(p) => set({ page: p > 1 ? String(p) : null }, { keepPage: true })} />
    </div>
  );
}

function EventItem({ event: e }: { event: EventRow }) {
  const where = e.place ?? DISCLOSURE[e.disclosure];
  const meta = [e.type ?? (e.category ? EVENT_CATEGORY[e.category] : null), [where, e.city].filter(Boolean).join(", ")].filter(Boolean).join(" · ");
  const deadline = e.deadlines.toSorted((a, b) => a.dueAt.localeCompare(b.dueAt))[0];
  const details = e.summary || e.talent || e.contactText;
  return (
    <li className="border-t border-border first:border-t-0">
      <Collapsible>
        <div className="flex flex-wrap items-start gap-x-4 gap-y-2 p-3">
          <span className="flex w-28 shrink-0 flex-col">
            <span className="text-small font-bold text-foreground">{dayRange(e.startsOn, e.endsOn)}</span>
            <span className="text-micro text-muted-foreground">{e.dateStatus === "to_confirm" ? "Dates to confirm" : e.time ?? ""}</span>
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-small font-bold text-foreground">{e.name}</span>
            {meta && <span className="text-micro text-muted-foreground">{meta}</span>}
            <span className="flex flex-wrap gap-1.5">
              {e.cost && <Badge>{e.cost}</Badge>}
              {e.rsvpStatus && <Badge>{RSVP_STATUS[e.rsvpStatus]}</Badge>}
              {deadline && <Badge strong>{deadline.kind === "credential" ? "Credentials" : "Deadline"} close {new Date(deadline.dueAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles", timeZoneName: "short" })}</Badge>}
              {e.tags.slice(0, 4).map((t) => (
                <Badge key={t} quiet>{t}</Badge>
              ))}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            {e.children > 0 && (
              <Link href={`/pr/events?within=${e.id}`} className="rounded-full border border-border px-3 py-1.5 text-caption font-bold text-foreground hover:border-ring">
                {e.children} events
              </Link>
            )}
            {e.rsvpUrl && (
              <a href={e.rsvpUrl} target="_blank" rel="noreferrer" aria-label={`Link for ${e.name}`} className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
                <ExternalLink aria-hidden className="size-4" />
              </a>
            )}
            {details && (
              <CollapsibleTrigger aria-label={`Details for ${e.name}`} className="group flex size-8 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50">
                <ChevronDown aria-hidden className="size-4 transition-transform duration-fast group-data-[state=open]:rotate-180" />
              </CollapsibleTrigger>
            )}
          </span>
        </div>
        {details && (
          <CollapsibleContent>
            <dl className="grid gap-2 border-t border-border bg-nia-surface p-3 text-small sm:grid-cols-[8rem_1fr]">
              {e.summary && (
                <>
                  <dt className="font-semibold text-muted-foreground">About</dt>
                  <dd className="text-foreground"><LinkedText text={e.summary} /></dd>
                </>
              )}
              {e.talent && (
                <>
                  <dt className="font-semibold text-muted-foreground">Talent</dt>
                  <dd className="text-foreground"><LinkedText text={e.talent} /></dd>
                </>
              )}
              {e.contactText && (
                <>
                  <dt className="font-semibold text-muted-foreground">Contacts</dt>
                  <dd className="break-words text-foreground"><LinkedText text={e.contactText} /></dd>
                </>
              )}
            </dl>
          </CollapsibleContent>
        )}
      </Collapsible>
    </li>
  );
}

function Badge({ children, strong = false, quiet = false }: { children: React.ReactNode; strong?: boolean; quiet?: boolean }) {
  return (
    <span
      className={cn(
        "rounded-sm border px-1.5 py-0.5 text-meta font-semibold whitespace-nowrap",
        strong ? "border-status-pending-foreground/30 bg-status-pending text-status-pending-foreground" : "border-border bg-nia-panel text-muted-foreground",
        quiet && "bg-transparent",
      )}
    >
      {children}
    </span>
  );
}
