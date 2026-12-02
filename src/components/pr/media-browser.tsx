"use client";

import Link from "next/link";
import { Building2, Mail, Users } from "lucide-react";

import { cn } from "@/lib/utils";
import { ORG_KIND, FLAG } from "@/features/pr/labels";
import type { ContactDetail, ContactRow, OrganizationRow, OrgKind } from "@/features/pr/types";
import { ChipMenu, ChipRow, FilterChip, ResultCount, SearchField } from "@/components/nia/filter-bar";
import { EmptyState } from "@/components/nia/empty-state";
import { NotYet } from "@/components/nia/not-yet";
import { PersonPicture } from "@/components/nia/cast-crew-row";
import { ContactPanel } from "@/components/pr/contact-panel";
import { Pager } from "@/components/pr/pager";
import { useDebouncedSearch, useUrlFilters } from "@/components/pr/use-url-filters";

// PR → Media (plan, section 8): who to pitch. Contacts from the licensed directory and the
// workspace's own, or the organizations they work at (Explore's outlets, studios, platforms and
// festivals for everyone). Filters live in the address; the database returns one page at a time.

const KIND_OPTIONS = [{ value: "all", label: "All" }, ...Object.entries(ORG_KIND).map(([value, label]) => ({ value, label }))];

type Props = {
  view: "contacts" | "organizations";
  q: string;
  kind: OrgKind | null;
  hasEmail: boolean;
  page: number;
  pageSize: number;
  total: number;
  directory: boolean;
  contacts: ContactRow[];
  organizations: OrganizationRow[];
  selected: ContactDetail | null;
};

export function MediaBrowser({ view, q, kind, hasEmail, page, pageSize, total, directory, contacts, organizations, selected }: Props) {
  const current = { view: view === "contacts" ? undefined : view, q: q || undefined, kind: kind ?? undefined, email: hasEmail ? "1" : undefined, page: page > 1 ? String(page) : undefined, contact: selected?.id };
  const { set, pending } = useUrlFilters(current);
  const [search, setSearch] = useDebouncedSearch(q, (next) => set({ q: next || null, contact: null }));
  const noun = view === "contacts" ? (total === 1 ? "contact" : "contacts") : total === 1 ? "organization" : "organizations";

  return (
    <div className="flex flex-col gap-6 lg:in-data-[preview-panel=open]:pr-(--preview-panel-w)">
      <div className="flex flex-col gap-3">
        <SearchField
          label={view === "contacts" ? "Search contacts" : "Search organizations"}
          placeholder={view === "contacts" ? "Name, organization, address or notes" : "Outlet, agency, brand, studio or venue"}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <ChipRow>
          <FilterChip on={view === "contacts"} onClick={() => set({ view: null, contact: null })}>
            <Users aria-hidden className="size-4" /> Contacts
          </FilterChip>
          <FilterChip on={view === "organizations"} onClick={() => set({ view: "organizations", contact: null, email: null })}>
            <Building2 aria-hidden className="size-4" /> Organizations
          </FilterChip>
          <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-border" />
          <ChipMenu label="Type" value={kind ?? "all"} defaultValue="all" options={KIND_OPTIONS} columns={2} onChange={(v) => set({ kind: v === "all" ? null : v })} />
          {view === "contacts" && (
            <FilterChip on={hasEmail} onClick={() => set({ email: hasEmail ? null : "1" })}>
              <Mail aria-hidden className="size-4" /> Has email
            </FilterChip>
          )}
          <ResultCount className={cn("ml-auto transition-opacity duration-fast", pending && "opacity-50")}>
            {total.toLocaleString()} {noun}
          </ResultCount>
        </ChipRow>
      </div>

      {view === "contacts" ? (
        !directory && contacts.length === 0 ? (
          <EmptyState
            icon={Users}
            message="The media directory is licensed: Talia Howard approves who can see it. Your own contacts show here too, once you add them."
            action={<NotYet>Applying for access and adding your own contacts open in step P2.</NotYet>}
          />
        ) : contacts.length === 0 ? (
          <p className="text-sm text-muted-foreground">No one matches these filters.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-2xl text-left text-small">
              <thead className="bg-nia-surface text-micro font-bold text-muted-foreground">
                <tr>
                  <th scope="col" className="w-12 p-3 font-bold"><span className="sr-only">Picture</span></th>
                  <th scope="col" className="p-3 font-bold">Name</th>
                  <th scope="col" className="p-3 font-bold">Organization</th>
                  <th scope="col" className="p-3 font-bold max-md:hidden">Reach them by</th>
                </tr>
              </thead>
              <tbody>
                {contacts.map((c) => {
                  const open = selected?.id === c.id;
                  return (
                    <tr key={c.id} aria-selected={open} className={cn("border-t border-border", open && "bg-accent")}>
                      <td className="p-3"><PersonPicture name={c.name} className="size-8 [&_span]:text-micro" /></td>
                      <td className="p-3">
                        <button type="button" onClick={() => set({ contact: c.id }, { keepPage: true })} className="flex flex-col items-start rounded-sm text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                          <span className="font-bold text-foreground hover:underline">{c.name}</span>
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
                          <span className="flex flex-col">
                            <span className="text-foreground">{c.organization.name}</span>
                            <span className="text-micro text-muted-foreground">{ORG_KIND[c.organization.kind]}</span>
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="max-w-64 truncate p-3 text-muted-foreground max-md:hidden">{c.email ?? (c.website ? "Form or website" : "—")}</td>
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
                <th scope="col" className="w-28 p-3 font-bold">Contacts</th>
              </tr>
            </thead>
            <tbody>
              {organizations.map((o) => (
                <tr key={o.id} className="border-t border-border">
                  <td className="p-3">
                    <span className="flex flex-col">
                      <span className="font-bold text-foreground">{o.name}</span>
                      {o.description && <span className="line-clamp-1 text-micro text-muted-foreground">{o.description}</span>}
                    </span>
                  </td>
                  <td className="p-3 text-foreground">
                    {ORG_KIND[o.kind]}
                    {o.city && <span className="text-muted-foreground"> · {o.city}</span>}
                  </td>
                  <td className="max-w-56 truncate p-3 max-md:hidden">
                    {o.website ? (
                      <a href={o.website} target="_blank" rel="noreferrer" className="text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
                        {o.website.replace(/^https?:\/\//, "")}
                      </a>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="p-3">
                    {o.contacts > 0 ? (
                      <Link
                        href={`/pr/media?q=${encodeURIComponent(o.name)}`}
                        className="rounded-sm font-semibold text-foreground underline-offset-2 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        {o.contacts}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">0</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pager page={page} pageSize={pageSize} total={total} onPage={(p) => set({ page: p > 1 ? String(p) : null }, { keepPage: true })} />

      {selected && <ContactPanel contact={selected} onClose={() => set({ contact: null }, { keepPage: true })} />}
    </div>
  );
}
