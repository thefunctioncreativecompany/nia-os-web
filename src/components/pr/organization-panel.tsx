"use client";

import Link from "next/link";
import { Globe, MapPin, Phone } from "lucide-react";

import { ORG_KIND } from "@/features/pr/labels";
import type { OrganizationDetail } from "@/features/pr/types";
import { SidePanel } from "@/components/nia/side-panel";
import { PersonPicture } from "@/components/nia/cast-crew-row";
import { LinkedText } from "@/components/pr/linked-text";
import { ReachButtons } from "@/components/pr/reach-buttons";
import { OrgLogo } from "@/components/pr/org-logo";

// An organization in the right-hand panel (Ika, 2026-12-02): what it is, where it's based, its
// people (each opening their own panel, with Email, Call and Text) and its recent press: what it
// wrote for titles on Explore, from their press kits. Sections with nothing in them stay out.

const digits = (phone: string) => phone.replace(/[^\d+]/g, "");

export function OrganizationPanel({ organization: o, onClose, onOpenContact }: { organization: OrganizationDetail; onClose: () => void; onOpenContact: (id: string) => void }) {
  const line = "flex items-start gap-2 text-small";
  const icon = "mt-0.5 size-4 shrink-0 text-muted-foreground";
  return (
    <SidePanel label={o.name} onClose={onClose}>
      <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-5">
        <header className="flex items-center gap-3">
          <OrgLogo name={o.name} logo={o.logo} className="size-14 [&_span]:text-small" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 className="text-subtitle font-semibold text-foreground">{o.name}</h2>
            <p className="text-small text-muted-foreground">{ORG_KIND[o.kind]}</p>
          </div>
        </header>

        {o.description && (
          <p className="text-small leading-relaxed text-foreground">
            <LinkedText text={o.description} />
          </p>
        )}

        {(o.based || o.address || o.website || o.phone) && (
          <ul className="flex flex-col gap-2">
            {(o.based || o.address) && (
              <li className={line}>
                <MapPin aria-hidden className={icon} />
                <span className="flex flex-col text-foreground">
                  {o.based && <span>{o.based}</span>}
                  {o.address && o.address !== o.based && <span className="text-muted-foreground">{o.address}</span>}
                </span>
              </li>
            )}
            {o.website && (
              <li className={line}>
                <Globe aria-hidden className={icon} />
                <a href={o.website} target="_blank" rel="noreferrer" className="min-w-0 truncate text-foreground underline underline-offset-2 hover:text-nia-blue">
                  {o.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                </a>
              </li>
            )}
            {o.phone && (
              <li className={line}>
                <Phone aria-hidden className={icon} />
                <a href={`tel:${digits(o.phone)}`} className="text-foreground underline underline-offset-2 hover:text-nia-blue">
                  {o.phone}
                </a>
              </li>
            )}
          </ul>
        )}

        {o.contacts.length > 0 && (
          <section aria-labelledby="org-people" className="flex flex-col gap-2">
            <h3 id="org-people" className="text-small font-bold text-foreground">
              People <span className="font-medium text-muted-foreground">{o.contacts.length}</span>
            </h3>
            <ul className="-mx-2 flex flex-col">
              {o.contacts.map((c) => (
                <li key={c.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors duration-fast hover:bg-muted/60">
                  <button type="button" onClick={() => onOpenContact(c.id)} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-sm text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                    <PersonPicture name={c.name} className="size-8 [&_span]:text-micro" />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-small font-semibold text-foreground">{c.name}</span>
                      {(c.desk || c.title) && <span className="truncate text-micro text-muted-foreground">{c.desk ? "Desk" : c.title}</span>}
                    </span>
                  </button>
                  <ReachButtons name={c.name} email={c.email} phone={c.phone} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {o.press.length > 0 && (
          <section aria-labelledby="org-press" className="flex flex-col gap-2">
            <h3 id="org-press" className="text-small font-bold text-foreground">Recent press</h3>
            <ul className="flex flex-col gap-3">
              {o.press.map((p) => (
                <li key={p.href} className="flex flex-col gap-0.5 text-small">
                  <a href={p.href} target="_blank" rel="noreferrer" className="text-foreground underline-offset-2 hover:underline">
                    {p.title}
                  </a>
                  <span className="text-micro text-muted-foreground">
                    {p.review ? "Review" : "Article"} ·{" "}
                    {p.aboutHref ? (
                      <Link href={p.aboutHref} className="underline underline-offset-2 hover:text-foreground">
                        {p.about}
                      </Link>
                    ) : (
                      p.about
                    )}
                    {p.year ? ` (${p.year})` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {o.origin && <p className="mt-auto text-micro text-muted-foreground">From {o.origin}</p>}
      </div>
    </SidePanel>
  );
}
