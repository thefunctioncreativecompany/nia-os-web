import { Suspense } from "react";
import type { Metadata } from "next";

import { CONTACTS_PAGE, getContact, getPrAccess, listOrganizations, ORGS_PAGE, searchContacts } from "@/features/pr/data";
import { ORG_KIND } from "@/features/pr/labels";
import type { OrgKind } from "@/features/pr/types";
import { MediaBrowser } from "@/components/pr/media-browser";
import { PrListSkeleton } from "@/components/pr/list-skeleton";
import { PrNotReady } from "@/components/pr/not-ready";

export const metadata: Metadata = {
  title: "Media · PR · Nia OS",
};

export default function Page({ searchParams }: PageProps<"/pr/media">) {
  return (
    <Suspense fallback={<PrListSkeleton label="Loading media" />}>
      <Media searchParams={searchParams} />
    </Suspense>
  );
}

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

async function Media({ searchParams }: Pick<PageProps<"/pr/media">, "searchParams">) {
  const params = await searchParams;
  const view = one(params.view) === "organizations" ? "organizations" : "contacts";
  const q = one(params.q).slice(0, 120);
  const kind = one(params.kind) in ORG_KIND ? (one(params.kind) as OrgKind) : null;
  const hasEmail = one(params.email) === "1";
  const page = Math.max(1, Math.min(500, Number.parseInt(one(params.page), 10) || 1));
  const contactId = one(params.contact);

  const { supabase, ready, directory } = await getPrAccess();
  if (!ready) return <PrNotReady />;

  const [contacts, organizations, selected] = await Promise.all([
    view === "contacts" ? searchContacts(supabase, { q, kind, hasEmail, page }) : Promise.resolve({ rows: [], total: 0 }),
    view === "organizations" ? listOrganizations(supabase, { q, kind, page }) : Promise.resolve({ rows: [], total: 0 }),
    contactId ? getContact(supabase, contactId) : Promise.resolve(null),
  ]);

  return (
    <MediaBrowser
      view={view}
      q={q}
      kind={kind}
      hasEmail={hasEmail}
      page={page}
      pageSize={view === "contacts" ? CONTACTS_PAGE : ORGS_PAGE}
      total={view === "contacts" ? contacts.total : organizations.total}
      directory={directory}
      contacts={contacts.rows}
      organizations={organizations.rows}
      selected={selected}
    />
  );
}
