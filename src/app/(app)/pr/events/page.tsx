import { Suspense } from "react";
import type { Metadata } from "next";

import { EVENTS_PAGE, getPrAccess, listEventPosters, listEvents } from "@/features/pr/data";
import { EVENT_CATEGORY } from "@/features/pr/labels";
import type { EventCategory } from "@/features/pr/types";
import { EventPosters } from "@/components/pr/event-posters";
import { EventsBrowser } from "@/components/pr/events-browser";
import { PrListSkeleton } from "@/components/pr/list-skeleton";
import { PrNotReady } from "@/components/pr/not-ready";

export const metadata: Metadata = {
  title: "Events · PR · Nia OS",
};

export default function Page({ searchParams }: PageProps<"/pr/events">) {
  return (
    <Suspense fallback={<PrListSkeleton label="Loading events" />}>
      <Events searchParams={searchParams} />
    </Suspense>
  );
}

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

async function Events({ searchParams }: Pick<PageProps<"/pr/events">, "searchParams">) {
  const params = await searchParams;
  const q = one(params.q).slice(0, 120);
  const when = one(params.when) === "past" ? "past" : one(params.when) === "all" ? "all" : "upcoming";
  const category = one(params.category) in EVENT_CATEGORY ? (one(params.category) as EventCategory) : null;
  const tag = one(params.tag).slice(0, 60) || null;
  const view = one(params.view) === "list" ? "list" : "gallery";
  const within = one(params.within) || null;
  const page = Math.max(1, Math.min(200, Number.parseInt(one(params.page), 10) || 1));

  const { supabase, ready } = await getPrAccess();
  if (!ready) return <PrNotReady />;
  // Today's date where the team works (Talia's list is Los Angeles time).
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  // The poster rows lead the plain upcoming view only, not a search, a filter or an umbrella's own events.
  const showPosters = when === "upcoming" && !q && !category && !tag && !within && page === 1;
  const [result, posters] = await Promise.all([
    listEvents(supabase, { q, category, tag, when, within, page }, today),
    showPosters ? listEventPosters(supabase, today) : Promise.resolve([]),
  ]);

  return (
    <EventsBrowser
      q={q}
      when={when}
      category={category}
      tag={tag}
      view={view}
      page={page}
      pageSize={EVENTS_PAGE}
      total={result.total}
      rows={result.rows}
      within={result.within}
      featured={posters.length > 0 ? <EventPosters posters={posters} today={today} /> : undefined}
    />
  );
}
