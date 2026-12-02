"use client";

import { Building2, Mail, Users } from "lucide-react";

import { cn } from "@/lib/utils";
import { ORG_KIND, FLAG } from "@/features/pr/labels";
import type { ContactDetail, ContactRow, OrganizationDetail, OrganizationRow, OrgKind } from "@/features/pr/types";
import { ChipMenu, ChipRow, FilterChip, ResultCount, SearchField } from "@/components/nia/filter-bar";
import { EmptyState } from "@/components/nia/empty-state";
import { NotYet } from "@/components/nia/not-yet";
import { PersonPicture } from "@/components/nia/cast-crew-row";
import { ContactPanel } from "@/components/pr/contact-panel";
import { OrganizationPanel } from "@/components/pr/organization-panel";
import { PrListHeader } from "@/components/pr/pr-categories";
import { ReachButtons } from "@/components/pr/reach-buttons";
import { Pager } from "@/components/pr/pager";
import { useDebouncedSearch, useUrlFilters } from "@/components/pr/use-url-filters";

// PR → Contacts (plan, section 8): who to pitch. People from the licensed directory and the
// workspace's own, or, switched to Organizations, the places they work (Explore's outlets, studios,
// platforms and festivals for everyone). A whole row opens its panel on the right (Ika,
// 2026-12-02); Email, Call and Text sit on each person's row. Filters live in the address; the
// database returns one page at a time.

const KIND_OPTIONS = [{ value: "all", label: "All" }, ...Object.entries(ORG_KIND).map(([value, label]) => ({ value, label }))];

type Props = {
  view: "people" | "organizations";
  q: string;
  kind: OrgKind | null;
  hasEmail: boolean;
  page: number;
  pageSize: number;
  total: number;
  directory: boolean;
  people: ContactRow[];
  organizations: OrganizationRow[];
  contact: ContactDetail | null;
  organization: OrganizationDetail | null;
};

// A row you can click anywhere, grey under the pointer (Cast & crew's rows). The name inside is a
// button too, so the keyboard reaches each row; its click is the row's click.
const rowClass = (open: boolean) => cn("cursor-pointer border-t border-border transition-colors duration-fast hover:bg-muted/60", open && "bg-accent hover:bg-accent");
const nameButton = "flex flex-col items-start rounded-sm text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

export function ContactsBrowser({ view, q, kind, hasEmail, page, pageSize, total, directory, people, organizations, contact, organization }: Props) {
  const current = {
    view: view === "people" ? undefined : view,
    q: q || undefined,
    kind: kind ?? undefined,
    email: hasEmail ? "1" : undefined,
    page: page > 1 ? String(page) : undefined,
    contact: contact?.id,
    org: organization?.id,
  };
  const { set, pending } = useUrlFilters(current);
  const [search, setSearch] = useDebouncedSearch(q, (next) => set({ q: next || null, contact: null, org: null }));
  const noun = view === "people" ? (total === 1 ? "person" : "people") : total === 1 ? "organization" : "organizations";
  const openContact = (id: string) => set({ contact: id, org: null }, { keepPage: true });
  const openOrg = (id: string) => set({ org: id, contact: null }, { keepPage: true });

  return (
    <div className="flex flex-col gap-6 lg:in-data-[preview-panel=open]:pr-(--preview-panel-w)">
      <PrListHeader
        search={
          <SearchField
            label={view === "people" ? "Search people" : "Search organizations"}
            placeholder={view === "people" ? "Name, organization, address or notes" : "Outlet, agency, brand, studio or venue"}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        }
        filters={
          <ChipRow role="group" aria-label="Filters">
            <FilterChip on={view === "people"} onClick={() => set({ view: null, contact: null, org: null })}>
              <Users aria-hidden className="size-4" /> People
            </FilterChip>
            <FilterChip on={view === "organizations"} onClick={() => set({ view: "organizations", contact: null, org: null, email: null })}>
              <Building2 aria-hidden className="size-4" /> Organizations
            </FilterChip>
            <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-border" />
            <ChipMenu label="Type" value={kind ?? "all"} defaultValue="all" options={KIND_OPTIONS} columns={2} onChange={(v) => set({ kind: v === "all" ? null : v })} />
            {view === "people" && (
              <FilterChip on={hasEmail} onClick={() => set({ email: hasEmail ? null : "1" })}>
                <Mail aria-hidden className="size-4" /> Has email
              </FilterChip>
            )}
            <ResultCount className={cn("ml-auto transition-opacity duration-fast", pending && "opacity-50")}>
              {total.toLocaleString()} {noun}
            </ResultCount>
          </ChipRow>
        }
      />

      {view === "people" ? (
        !directory && people.length === 0 ? (
          <EmptyState
            icon={Users}
            message="The media directory is licensed: Talia Howard approves who can see it. Your own contacts show here too, once you add them."
            action={<NotYet>Applying for access and adding your own contacts open in step P2.</NotYet>}
          />
        ) : people.length === 0 ? (
          <p className="text-sm text-muted-foreground">No one matches these filters.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-2xl text-left text-small">
              <thead className="bg-nia-surface text-micro font-bold text-muted-foreground">
                <tr>
                  <th scope="col" className="w-12 p-3 font-bold"><span className="sr-only">Picture</span></th>
                  <th scope="col" className="p-3 font-bold">Name</th>
                  <th scope="col" className="p-3 font-bold">Organization</th>
                  <th scope="col" className="w-40 p-3 font-bold">Reach them</th>
                </tr>
              </thead>
              <tbody>
                {people.map((c) => {
                  const open = contact?.id === c.id;
                  return (
                    <tr key={c.id} aria-selected={open} onClick={() => openContact(c.id)} className={rowClass(open)}>
                      <td className="p-3"><PersonPicture name={c.name} className="size-8 [&_span]:text-micro" /></td>
                      <td className="p-3">
                        <button type="button" className={nameButton}>
                          <span className="font-bold text-foreground">{c.name}</span>
                          <span className="flex flex-wrap gap-1.5 text-micro text-muted-foreground">
                            {c.desk ? "Desk" : c.title}
                            {c.flags.map((f) => (
                              <span key={f} className="rounded-sm border border-status-pending-foreground/30 bg-status-pending px-1.5 font-semibold text-status-pending-foreground">{FLAG[f] ?? f}</span>
                            ))}
                          </span>
                        </button>
                      </td>
                      <td className="p-3">
                        {c.organization ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openOrg(c.organization!.id);
                            }}
                            className="flex flex-col items-start rounded-sm text-left outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                          >
                            <span className="text-foreground">{c.organization.name}</span>
                            <span className="text-micro text-muted-foreground">{ORG_KIND[c.organization.kind]}</span>
                          </button>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="p-3">
                        {c.email || c.phone ? (
                          <ReachButtons name={c.name} email={c.email} phone={c.phone} className="-ml-2" />
                        ) : c.website ? (
                          <a href={c.website} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
                            Form or website
                          </a>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      ) : organizations.length === 0 ? (
        <p className="text-sm text-muted-foreground">No organization matches these filters.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-2xl text-left text-small">
            <thead className="bg-nia-surface text-micro font-bold text-muted-foreground">
              <tr>
                <th scope="col" className="p-3 font-bold">Organization</th>
                <th scope="col" className="p-3 font-bold">Type</th>
                <th scope="col" className="p-3 font-bold max-md:hidden">Website</th>
                <th scope="col" className="w-24 p-3 font-bold">People</th>
              </tr>
            </thead>
            <tbody>
              {organizations.map((o) => {
                const open = organization?.id === o.id;
                return (
                  <tr key={o.id} aria-selected={open} onClick={() => openOrg(o.id)} className={rowClass(open)}>
                    <td className="p-3">
                      <button type="button" className={nameButton}>
                        <span className="font-bold text-foreground">{o.name}</span>
                        {o.description && <span className="line-clamp-1 text-micro text-muted-foreground">{o.description}</span>}
                      </button>
                    </td>
                    <td className="p-3 text-foreground">
                      {ORG_KIND[o.kind]}
                      {o.city && <span className="text-muted-foreground"> · {o.city}</span>}
                    </td>
                    <td className="max-w-56 truncate p-3 max-md:hidden">
                      {o.website ? (
                        <a href={o.website} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
                          {o.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                        </a>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className={cn("p-3", o.contacts > 0 ? "font-semibold text-foreground" : "text-muted-foreground")}>{o.contacts}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Pager page={page} pageSize={pageSize} total={total} onPage={(p) => set({ page: p > 1 ? String(p) : null }, { keepPage: true })} />

      {contact && <ContactPanel contact={contact} onClose={() => set({ contact: null }, { keepPage: true })} onOpenOrganization={openOrg} />}
      {organization && <OrganizationPanel organization={organization} onClose={() => set({ org: null }, { keepPage: true })} onOpenContact={openContact} />}
    </div>
  );
}
