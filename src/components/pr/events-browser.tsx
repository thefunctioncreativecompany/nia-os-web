"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { CalendarDays, ChevronDown, Copy, ExternalLink, LayoutGrid, List, Mail, Tag, X } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { dayRange, DISCLOSURE, EVENT_CATEGORY, EVENTS_LIST_ID, eventTitle, monthLabel, RSVP_STATUS } from "@/features/pr/labels";
import type { EventCategory, EventRow } from "@/features/pr/types";
import type { EventLink } from "@/features/pr/event-details";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { buttonVariants } from "@/components/ui/button";
import { ChipMenu, ChipRow, FilterChip, ResultCount, SearchField } from "@/components/nia/filter-bar";
import { EmptyState } from "@/components/nia/empty-state";
import { SettleImage } from "@/components/nia/settle-image";
import { SidePanel } from "@/components/nia/side-panel";
import { AddPosterButton } from "@/components/pr/add-poster-button";
import { Pager } from "@/components/pr/pager";
import { LinkedText } from "@/components/pr/linked-text";
import { PrListHeader } from "@/components/pr/pr-categories";
import { useDebouncedSearch, useUrlFilters } from "@/components/pr/use-url-filters";

// PR → Events: what's coming up (or what happened, for "who handled it last year"), by month. An
// umbrella such as Miami Art Week is one entry; its own events open inside it. A venue shared only on
// RSVP or approval shows as that, never as an address.
// Laid out like Explore (Ika, 2026-12-02): the poster rows (`featured`, event-posters.tsx) lead the
// plain upcoming view, then every event as a gallery, month by month: an event with a poster shows
// it, one without gets a typographic card on Explore's grain gradients. A card opens the event in the
// right-hand panel. List keeps the compact rows with their details folded in.

const WHEN = [
  { value: "upcoming", label: "Upcoming" },
  { value: "past", label: "Past" },
  { value: "all", label: "All" },
];
const CATEGORIES = [{ value: "all", label: "All" }, ...Object.entries(EVENT_CATEGORY).map(([value, label]) => ({ value, label }))];
/** Explore's poster shape: the cards without a poster stand this way. */
const POSTER = 268 / 373;
const GRAINS = ["grain-1", "grain-2", "grain-3", "grain-4", "grain-5", "grain-6", "grain-7", "grain-8", "grain-9", "grain-10", "grain-11", "grain-12"];
/** The same gradient for an event every time (from its id). */
const grainOf = (id: string) => GRAINS[[...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % GRAINS.length];

type Props = {
  q: string;
  when: "upcoming" | "past" | "all";
  category: EventCategory | null;
  /** Only events with this tag (a tag tapped in an event's panel). */
  tag: string | null;
  view: "gallery" | "list";
  page: number;
  pageSize: number;
  total: number;
  rows: EventRow[];
  within: { id: string; name: string } | null;
  /** The poster rows, shown above the events on the plain upcoming view. */
  featured?: React.ReactNode;
};

export function EventsBrowser({ q, when, category, tag, view, page, pageSize, total, rows, within, featured }: Props) {
  const current = { q: q || undefined, when: when === "upcoming" ? undefined : when, category: category ?? undefined, tag: tag ?? undefined, view: view === "gallery" ? undefined : view, within: within?.id, page: page > 1 ? String(page) : undefined };
  const { set, pending } = useUrlFilters(current);
  const [search, setSearch] = useDebouncedSearch(q, (next) => set({ q: next || null }));
  const [openId, setOpenId] = useState<string | null>(null);
  const open = rows.find((e) => e.id === openId) ?? null;

  const months: { month: string; events: EventRow[] }[] = [];
  for (const e of rows) {
    const month = e.startsOn ? monthLabel(e.startsOn) : "Date to come";
    const last = months.at(-1);
    if (last?.month === month) last.events.push(e);
    else months.push({ month, events: [e] });
  }

  return (
    <div className="flex flex-col gap-6 lg:in-data-[preview-panel=open]:pr-(--preview-panel-w)">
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
            {tag && (
              <FilterChip on onClick={() => set({ tag: null })} aria-label={`Tag: ${tag}. Show all tags`}>
                <Tag aria-hidden className="size-4" /> {tag} <X aria-hidden className="size-4" />
              </FilterChip>
            )}
            <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-border" />
            <FilterChip on={view === "gallery"} onClick={() => set({ view: null }, { keepPage: true })}>
              <LayoutGrid aria-hidden className="size-4" /> Gallery
            </FilterChip>
            <FilterChip on={view === "list"} onClick={() => set({ view: "list" }, { keepPage: true })}>
              <List aria-hidden className="size-4" /> List
            </FilterChip>
            <ResultCount className={cn("ml-auto transition-opacity duration-fast", pending && "opacity-50")}>
              {total.toLocaleString()} {total === 1 ? "event" : "events"}
              {within ? ` in ${within.name}` : ""}
            </ResultCount>
          </ChipRow>
        }
      />

      {featured}

      <div id={EVENTS_LIST_ID} className="flex scroll-mt-24 flex-col gap-6">
        {rows.length === 0 ? (
          <EmptyState icon={CalendarDays} message={q || category || tag ? "No event matches these filters." : "No events here yet."} />
        ) : (
          months.map(({ month, events }) => (
            <section key={month} aria-label={month} className="flex flex-col gap-3">
              <h2 className="text-subtitle font-semibold text-foreground">{month}</h2>
              {view === "gallery" ? (
                <EventGallery events={events} label={month} openId={openId} onOpen={setOpenId} />
              ) : (
                <ul className="overflow-hidden rounded-xl border border-border">
                  {events.map((e) => (
                    <EventItem key={e.id} event={e} />
                  ))}
                </ul>
              )}
            </section>
          ))
        )}
      </div>

      <Pager page={page} pageSize={pageSize} total={total} onPage={(p) => set({ page: p > 1 ? String(p) : null }, { keepPage: true })} />

      {open && <EventPanel event={open} onClose={() => setOpenId(null)} />}
    </div>
  );
}

// Explore's gallery (film-gallery.tsx): justified rows, every card in a row the same height and as
// wide as its shape needs, filled left to right; a filler keeps the last row from stretching.
function EventGallery({ events, label, openId, onOpen }: { events: EventRow[]; label: string; openId: string | null; onOpen: (id: string) => void }) {
  return (
    <ul aria-label={label} className="flex flex-wrap gap-x-3 gap-y-6 [--row-h:11rem] sm:[--row-h:13rem] lg:[--row-h:15rem] 2xl:[--row-h:17rem]">
      {events.map((e) => {
        const aspect = e.image ? Math.min(1.78, Math.max(0.56, e.aspect ?? POSTER)) : POSTER;
        return (
          <li key={e.id} className="min-w-0" style={{ flexGrow: aspect, flexBasis: `calc(var(--row-h) * ${aspect})` }}>
            <EventCard event={e} aspect={aspect} open={openId === e.id} onOpen={() => onOpen(e.id)} />
          </li>
        );
      })}
      <li aria-hidden className="grow-[100]" />
    </ul>
  );
}

function EventCard({ event: e, aspect, open, onOpen }: { event: EventRow; aspect: number; open: boolean; onOpen: () => void }) {
  const title = eventTitle(e.name);
  const when = [dayRange(e.startsOn, e.endsOn), e.dateStatus === "to_confirm" ? "dates to confirm" : e.time].filter(Boolean).join(" · ");
  const where = [e.place ?? DISCLOSURE[e.disclosure], e.city].filter(Boolean).join(", ");
  const look = "group flex w-full flex-col gap-2 rounded-xl text-left text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
  const body = (
    <>
      <span
        className={cn(
          "relative block w-full overflow-hidden rounded-xl transition-[transform,box-shadow] duration-lift ease-glide group-hover:-translate-y-1 group-hover:shadow-card-hover group-focus-visible:-translate-y-1 motion-reduce:translate-y-0!",
          e.image ? "bg-muted" : grainOf(e.id),
          open && "ring-2 ring-nia-blue",
        )}
        style={{ aspectRatio: aspect } as CSSProperties}
      >
        {e.image ? (
          <SettleImage glide src={e.image} unoptimized alt="" fill sizes="(min-width: 96rem) 20vw, (min-width: 64rem) 25vw, (min-width: 48rem) 33vw, 50vw" className="object-cover" />
        ) : (
          <span aria-hidden className="absolute inset-0 flex flex-col justify-between p-4">
            <span className="text-caption font-semibold opacity-80">{e.type ?? (e.category ? EVENT_CATEGORY[e.category] : "")}</span>
            <span className="line-clamp-5 text-h3 leading-tight font-bold tracking-tight">{title}</span>
          </span>
        )}
        {e.children > 0 && <span className="absolute top-2.5 right-2.5 rounded-full bg-card/90 px-2.5 py-1 text-micro font-semibold text-foreground">{e.children} events</span>}
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="line-clamp-2 text-lead leading-snug font-semibold">{title}</span>
        <span className="truncate text-small text-muted-foreground">{when}</span>
        {where && <span className="truncate text-caption text-muted-foreground">{where}</span>}
      </span>
    </>
  );
  // An umbrella opens its own events; anything else opens in the panel.
  if (e.children > 0)
    return (
      <Link href={`/pr/events?within=${e.id}`} aria-label={`${title}, ${e.children} events`} className={look}>
        {body}
      </Link>
    );
  return (
    <button type="button" onClick={onOpen} aria-label={`${title}, ${when}`} aria-pressed={open} className={look}>
      {body}
    </button>
  );
}

// One event in the right-hand panel (Ika, 2026-12-02, PE1: easier to use): its picture first, then
// when and where, what it costs and any deadline, tags that find similar events, what it's about,
// who to contact (Email and Copy on each address) and its links. About, Contacts and links come
// tidied from the server (event-details.ts), so nothing shows twice.
function EventPanel({ event: e, onClose }: { event: EventRow; onClose: () => void }) {
  const title = eventTitle(e.name);
  const where = [e.place ?? DISCLOSURE[e.disclosure], e.city].filter(Boolean).join(", ");
  const deadlines = e.deadlines.toSorted((a, b) => a.dueAt.localeCompare(b.dueAt));
  const { about, contacts, links } = e.details;
  const [page, ...more] = links;
  return (
    <SidePanel label={title} onClose={onClose}>
      <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-5">
        <span
          className={cn("relative block h-72 max-w-full shrink-0 self-start overflow-hidden rounded-2xl", e.image ? "bg-muted" : grainOf(e.id))}
          style={{ aspectRatio: e.image ? Math.min(1.78, Math.max(0.56, e.aspect ?? POSTER)) : POSTER }}
        >
          {e.image ? (
            <SettleImage src={e.image} unoptimized alt="" fill sizes="20rem" className="object-cover" />
          ) : (
            <span aria-hidden className="absolute inset-0 flex flex-col justify-between p-4 text-foreground">
              <span className="text-caption font-semibold opacity-80">{e.type ?? (e.category ? EVENT_CATEGORY[e.category] : "")}</span>
              <span className="line-clamp-5 text-h3 leading-tight font-bold tracking-tight">{title}</span>
            </span>
          )}
        </span>
        {!e.image && <AddPosterButton eventId={e.id} eventName={title} />}

        <header className="flex flex-col gap-1">
          <h2 className="text-subtitle font-semibold text-foreground">{title}</h2>
          <p className="text-small text-foreground">
            {dayRange(e.startsOn, e.endsOn)}
            {e.dateStatus === "to_confirm" ? " · dates to confirm" : e.time ? ` · ${e.time}` : ""}
          </p>
          {where && <p className="text-small text-muted-foreground">{where}</p>}
          {(e.cost || e.rsvpStatus || deadlines.length > 0) && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {e.cost && <Badge>{e.cost}</Badge>}
              {e.rsvpStatus && <Badge>{RSVP_STATUS[e.rsvpStatus]}</Badge>}
              {deadlines.map((d) => (
                <Badge key={`${d.kind}-${d.dueAt}`} strong>
                  {d.kind === "credential" ? "Credentials" : "Deadline"} close {new Date(d.dueAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles", timeZoneName: "short" })}
                </Badge>
              ))}
            </div>
          )}
        </header>

        {e.tags.length > 0 && (
          <ul aria-label="Tags" className="flex flex-wrap gap-1.5">
            {e.tags.map((t) => (
              <li key={t}>
                <Link
                  href={`/pr/events?tag=${encodeURIComponent(t)}`}
                  title={`Events tagged ${t}`}
                  className="block rounded-full border border-border px-3 py-1 text-caption font-semibold text-foreground outline-none transition-colors duration-fast hover:border-foreground/40 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {t}
                </Link>
              </li>
            ))}
          </ul>
        )}

        {page && (
          <a href={page.href} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "secondary" }), "self-start")}>
            {page.label} <ExternalLink aria-hidden data-icon="inline-end" />
          </a>
        )}

        {about && <PanelSection title="About" text={about} />}
        {e.talent && <PanelSection title="Talent" text={e.talent} />}

        {contacts && (
          <section className="flex flex-col gap-1.5">
            <h3 className="text-small font-bold text-foreground">Contacts</h3>
            <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
              {contacts.people.length === contacts.emails.length
                ? contacts.people.map((who, i) => <ContactLine key={who} who={who} email={contacts.emails[i]} />)
                : [...contacts.people.map((who) => <ContactLine key={who} who={who} />), ...contacts.emails.map((m) => <ContactLine key={m} email={m} />)]}
              {contacts.links.map((l) => (
                <ContactLine key={l.href} link={l} />
              ))}
            </ul>
            {contacts.note && <p className="text-micro text-muted-foreground">{contacts.note}</p>}
          </section>
        )}

        {more.length > 0 && (
          <section className="flex flex-col gap-1.5">
            <h3 className="text-small font-bold text-foreground">Links</h3>
            <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
              {more.map((l) => (
                <ContactLine key={l.href} link={l} />
              ))}
            </ul>
          </section>
        )}

        {e.credit && <p className="mt-auto text-micro text-muted-foreground">{e.credit}</p>}
      </div>
    </SidePanel>
  );
}

// One line in Contacts or Links: who, and their email (Email, Copy) or web address (Open, Copy).
function ContactLine({ who, email, link }: { who?: string; email?: string; link?: EventLink }) {
  const address = email ?? link?.href;
  const copy = async () => {
    if (!address) return;
    await navigator.clipboard.writeText(address);
    toast.success(email ? "Email copied" : "Link copied");
  };
  const icon = "flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors duration-fast hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50";
  return (
    <li className="flex items-center gap-2 py-2 pr-1.5 pl-3">
      <span className="flex min-w-0 flex-1 flex-col">
        {who && <span className="text-small break-words text-foreground">{who}</span>}
        {email && <span className={cn("truncate", who ? "text-caption text-muted-foreground" : "text-small text-foreground")}>{email}</span>}
        {link && <span className="truncate text-small text-foreground">{link.label}</span>}
      </span>
      {email && (
        <a href={`mailto:${email}`} aria-label={`Email ${email}`} title="Email" className={icon}>
          <Mail aria-hidden className="size-4" />
        </a>
      )}
      {link && (
        <a href={link.href} target="_blank" rel="noreferrer" aria-label={`Open ${link.label}`} title="Open" className={icon}>
          <ExternalLink aria-hidden className="size-4" />
        </a>
      )}
      {address && (
        <button type="button" onClick={copy} aria-label={`Copy ${email ?? link?.label}`} title="Copy" className={icon}>
          <Copy aria-hidden className="size-4" />
        </button>
      )}
    </li>
  );
}

function PanelSection({ title, text }: { title: string; text: string }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="text-small font-bold text-foreground">{title}</h3>
      <p className="text-small leading-relaxed break-words text-foreground">
        <LinkedText text={text} />
      </p>
    </section>
  );
}

function EventItem({ event: e }: { event: EventRow }) {
  const where = e.place ?? DISCLOSURE[e.disclosure];
  const meta = [e.type ?? (e.category ? EVENT_CATEGORY[e.category] : null), [where, e.city].filter(Boolean).join(", ")].filter(Boolean).join(" · ");
  const deadline = e.deadlines.toSorted((a, b) => a.dueAt.localeCompare(b.dueAt))[0];
  const { about, contacts } = e.details;
  const contactText = contacts ? [...contacts.people, ...contacts.emails, ...contacts.links.map((l) => l.href)].join(" · ") : null;
  const details = about || e.talent || contactText;
  return (
    <li className="border-t border-border first:border-t-0">
      <Collapsible>
        <div className="flex flex-wrap items-start gap-x-4 gap-y-2 p-3">
          <span className="flex w-28 shrink-0 flex-col">
            <span className="text-small font-bold text-foreground">{dayRange(e.startsOn, e.endsOn)}</span>
            <span className="text-micro text-muted-foreground">{e.dateStatus === "to_confirm" ? "Dates to confirm" : e.time ?? ""}</span>
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-small font-bold text-foreground">{eventTitle(e.name)}</span>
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
              {about && (
                <>
                  <dt className="font-semibold text-muted-foreground">About</dt>
                  <dd className="text-foreground"><LinkedText text={about} /></dd>
                </>
              )}
              {e.talent && (
                <>
                  <dt className="font-semibold text-muted-foreground">Talent</dt>
                  <dd className="text-foreground"><LinkedText text={e.talent} /></dd>
                </>
              )}
              {contactText && (
                <>
                  <dt className="font-semibold text-muted-foreground">Contacts</dt>
                  <dd className="break-words text-foreground"><LinkedText text={contactText} /></dd>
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
