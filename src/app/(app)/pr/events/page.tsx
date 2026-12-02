import { Suspense } from "react";
import type { Metadata } from "next";

import { getSession } from "@/lib/supabase/session";
import { EVENTS_PAGE, getPrAccess, listEvents } from "@/features/pr/data";
import { EVENT_CATEGORY } from "@/features/pr/labels";
import type { EventCategory } from "@/features/pr/types";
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
  const within = one(params.within) || null;
  const page = Math.max(1, Math.min(200, Number.parseInt(one(params.page), 10) || 1));

  // Today's date where the team works (Talia's list is Los Angeles time).
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  const { supabase } = await getSession();
  const [{ ready }, result] = await Promise.all([getPrAccess(), listEvents(supabase, { q, category, when, within, page }, today)]);
  if (!ready) return <PrNotReady />;

  return <EventsBrowser q={q} when={when} category={category} page={page} pageSize={EVENTS_PAGE} total={result.total} rows={result.rows} within={result.within} />;
}
