import { Suspense } from "react";
import type { Metadata } from "next";

import { getPrAccess, listLeads } from "@/features/pr/data";
import { LEAD_KIND } from "@/features/pr/labels";
import type { LeadKind } from "@/features/pr/types";
import { LeadsList } from "@/components/pr/leads-list";
import { PrListSkeleton } from "@/components/pr/list-skeleton";
import { PrNotReady } from "@/components/pr/not-ready";

export const metadata: Metadata = {
  title: "Story leads · PR · Nia OS",
};

export default function Page({ searchParams }: PageProps<"/pr/intelligence/leads">) {
  return (
    <Suspense fallback={<PrListSkeleton label="Loading story leads" />}>
      <Leads searchParams={searchParams} />
    </Suspense>
  );
}

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

async function Leads({ searchParams }: Pick<PageProps<"/pr/intelligence/leads">, "searchParams">) {
  const params = await searchParams;
  const q = one(params.q).slice(0, 120);
  const kind = one(params.kind) in LEAD_KIND ? (one(params.kind) as LeadKind) : null;
  const { supabase, ready } = await getPrAccess();
  if (!ready) return <PrNotReady />;
  return <LeadsList q={q} kind={kind} rows={await listLeads(supabase, { q, kind })} />;
}
