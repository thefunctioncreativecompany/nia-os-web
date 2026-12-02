import { Suspense } from "react";
import type { Metadata } from "next";

import { getSession } from "@/lib/supabase/session";
import { CONTACTS_PAGE, getContact, getOrganization, getPrAccess, listOrganizations, ORGS_PAGE, searchContacts } from "@/features/pr/data";
import { ORG_KIND } from "@/features/pr/labels";
import type { OrgKind } from "@/features/pr/types";
import { ContactsBrowser } from "@/components/pr/contacts-browser";
import { PrListSkeleton } from "@/components/pr/list-skeleton";
import { PrNotReady } from "@/components/pr/not-ready";

export const metadata: Metadata = {
  title: "Contacts · PR · Nia OS",
};

export default function Page({ searchParams }: PageProps<"/pr/contacts">) {
  return (
    <Suspense fallback={<PrListSkeleton label="Loading contacts" />}>
      <Contacts searchParams={searchParams} />
    </Suspense>
  );
}

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

async function Contacts({ searchParams }: Pick<PageProps<"/pr/contacts">, "searchParams">) {
  const params = await searchParams;
  const view = one(params.view) === "organizations" ? "organizations" : "people";
  const q = one(params.q).slice(0, 120);
  const kind = one(params.kind) in ORG_KIND ? (one(params.kind) as OrgKind) : null;
  const hasEmail = one(params.email) === "1";
  const page = Math.max(1, Math.min(500, Number.parseInt(one(params.page), 10) || 1));
  // One panel at a time: a person, or an organization.
  const contactId = one(params.contact);
  const orgId = contactId ? "" : one(params.org);

  // The access check and the list are asked side by side (performance audit, 2026-12-02).
  const { supabase } = await getSession();
  const [{ ready, directory }, people, organizations, contact, organization] = await Promise.all([
    getPrAccess(),
    view === "people" ? searchContacts(supabase, { q, kind, hasEmail, page }) : Promise.resolve({ rows: [], total: 0 }),
    view === "organizations" ? listOrganizations(supabase, { q, kind, page }) : Promise.resolve({ rows: [], total: 0 }),
    contactId ? getContact(supabase, contactId) : Promise.resolve(null),
    orgId ? getOrganization(supabase, orgId) : Promise.resolve(null),
  ]);
  if (!ready) return <PrNotReady />;

  return (
    <ContactsBrowser
      view={view}
      q={q}
      kind={kind}
      hasEmail={hasEmail}
      page={page}
      pageSize={view === "people" ? CONTACTS_PAGE : ORGS_PAGE}
      total={view === "people" ? people.total : organizations.total}
      directory={directory}
      people={people.rows}
      organizations={organizations.rows}
      contact={contact}
      organization={organization}
    />
  );
}
