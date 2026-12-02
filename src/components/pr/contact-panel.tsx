"use client";

import { ExternalLink, FileText, Globe, Mail, Phone } from "lucide-react";

import { dayRange, FLAG, ORG_KIND } from "@/features/pr/labels";
import type { ContactDetail } from "@/features/pr/types";
import { SidePanel } from "@/components/nia/side-panel";
import { PersonPicture } from "@/components/nia/cast-crew-row";
import { NotYet } from "@/components/nia/not-yet";
import { LinkedText } from "@/components/pr/linked-text";
import { ReachButtons } from "@/components/pr/reach-buttons";

// A contact in the right-hand panel (the Cast & crew profile panel's pattern): who they are, how to
// reach them one at a time, the events and story leads they handle, and the directory's notes. No
// "copy all" or export: directory rows never leave NiaPR (D11).

const ICON = { email: Mail, phone: Phone, website: Globe, form: FileText, instagram: Globe, other: Globe } as const;
const href = (kind: string, value: string) => (kind === "email" ? `mailto:${value}` : kind === "phone" ? `tel:${value.replace(/[^\d+]/g, "")}` : value);

export function ContactPanel({ contact, onClose, onOpenOrganization }: { contact: ContactDetail; onClose: () => void; onOpenOrganization?: (id: string) => void }) {
  return (
    <SidePanel label={contact.name} onClose={onClose}>
      <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-5">
        <header className="flex items-center gap-3">
          <PersonPicture name={contact.name} className="size-14" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 className="text-subtitle font-semibold text-foreground">{contact.name}</h2>
            <p className="text-small text-muted-foreground">
              {contact.desk ? "Desk" : contact.title}
              {(contact.desk || contact.title) && contact.organization && " · "}
              {contact.organization &&
                (onOpenOrganization ? (
                  <button type="button" onClick={() => onOpenOrganization(contact.organization!.id)} className="rounded-sm text-foreground underline underline-offset-2 outline-none hover:text-nia-blue focus-visible:ring-3 focus-visible:ring-ring/50">
                    {contact.organization.name}
                  </button>
                ) : (
                  contact.organization.name
                ))}
              {contact.organization && ` · ${ORG_KIND[contact.organization.kind]}`}
            </p>
          </div>
        </header>

        <ReachButtons name={contact.name} email={contact.email} phone={contact.phone} className="-mt-2 -ml-2" />

        {contact.flags.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {contact.flags.map((f) => (
              <li key={f} className="rounded-sm border border-status-pending-foreground/30 bg-status-pending px-2 py-0.5 text-caption font-semibold text-status-pending-foreground">
                {FLAG[f] ?? f}
              </li>
            ))}
          </ul>
        )}

        <section aria-labelledby="reach" className="flex flex-col gap-2">
          <h3 id="reach" className="text-small font-bold text-foreground">Reach them by</h3>
          {contact.channels.length === 0 ? (
            <p className="text-small text-muted-foreground">No address in the directory yet.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {contact.channels.map((c) => {
                const Icon = ICON[c.kind];
                return (
                  <li key={`${c.kind}-${c.value}`} className="flex items-center gap-2 text-small">
                    <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                    <a
                      href={href(c.kind, c.value)}
                      target={c.kind === "email" || c.kind === "phone" ? undefined : "_blank"}
                      rel="noreferrer"
                      className="min-w-0 truncate text-foreground underline-offset-2 hover:underline"
                    >
                      {c.kind === "form" ? "Request form" : c.value.replace(/^https?:\/\//, "")}
                    </a>
                    {c.kind === "form" && <ExternalLink aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />}
                    {(c.label === "related" || c.flag) && (
                      <span className="shrink-0 text-micro text-muted-foreground">
                        {c.flag === "malformed" ? "check before sending" : c.flag === "outdated" ? "older address" : "someone else there"}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <NotYet>Pitching from Nia opens in step P2.</NotYet>
        </section>

        {contact.events.length > 0 && (
          <section aria-labelledby="events" className="flex flex-col gap-2">
            <h3 id="events" className="text-small font-bold text-foreground">Events they handle</h3>
            <ul className="flex flex-col gap-1">
              {contact.events.map((e) => (
                <li key={e.id} className="flex justify-between gap-3 text-small">
                  <span className="min-w-0 truncate text-foreground">{e.name}</span>
                  <span className="shrink-0 text-muted-foreground">{dayRange(e.startsOn, null)}{e.startsOn ? ` ${e.startsOn.slice(0, 4)}` : ""}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {contact.leads.length > 0 && (
          <section aria-labelledby="leads" className="flex flex-col gap-2">
            <h3 id="leads" className="text-small font-bold text-foreground">Story leads</h3>
            <ul className="flex flex-col gap-1">
              {contact.leads.map((l) => (
                <li key={l.id} className="text-small text-foreground">{l.title}</li>
              ))}
            </ul>
          </section>
        )}

        {contact.notes && (
          <section aria-labelledby="notes" className="flex flex-col gap-2">
            <h3 id="notes" className="text-small font-bold text-foreground">Notes</h3>
            <ul className="flex flex-col gap-1 text-small text-muted-foreground">
              {contact.notes.split(" | ").map((n, i) => (
                <li key={i} className="break-words">
                  <LinkedText text={n} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {contact.origin && <p className="mt-auto text-micro text-muted-foreground">From {contact.origin}</p>}
      </div>
    </SidePanel>
  );
}
