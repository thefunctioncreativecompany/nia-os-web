import type { CSSProperties } from "react";

import { SettleImage } from "@/components/nia/settle-image";
import { ScrollRow } from "@/components/nia/scroll-row";
import { ViewAll } from "@/components/nia/view-all";
import { ROW_CELL, ROW_SIZES } from "@/components/explore/row-cell";
import { ROW_MAX } from "@/lib/rows";
import { EVENTS_LIST_ID, eventTitle } from "@/features/pr/labels";
import type { EventPoster } from "@/features/pr/types";

// Event posters above the events list (Ika, 2026-12-02: "a carousel, like New on Explore"): the same
// rows as Explore's Recently added (ScrollRow, ROW_CELL, each card at its poster's true shape and a
// common height), at most ten a row with View all for the rest. New this week leads, then each
// umbrella (Miami Art Week, whose View all opens its own list), then everything else. A card opens
// the event's own page (RSVP, tickets or the film's page) in a new tab. The pictures are private
// (pr-posters bucket, 20261202000000_pr_event_posters.sql) and come as links that last an hour.

/** Explore's poster shape (title-card.tsx), so a card here stands as tall as a poster there. */
const POSTER = 268 / 373;
/** Banners wider than this are cropped to it, so one flyer never fills a screen. */
const WIDEST = 1.78;
const NARROWEST = 0.56;
const NEW_FOR_DAYS = 7;

const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const parts = (d: string) => d.split("-").map(Number) as [number, number, number];
const shortDay = (d: string) => `${SHORT[parts(d)[1] - 1]} ${parts(d)[2]}`;
const daysBetween = (a: string, b: string) => {
  const [ay, am, ad] = parts(a);
  const [by, bm, bd] = parts(b);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
};
const aspectOf = (p: EventPoster) => Math.min(WIDEST, Math.max(NARROWEST, p.aspect));
// What's on today or soonest first; an event that began earlier and is still running counts as today.
const byStart = (today: string) => (a: EventPoster, b: EventPoster) => {
  const day = (p: EventPoster) => (p.startsOn < today ? today : p.startsOn);
  return day(a).localeCompare(day(b)) || a.start - b.start || a.name.localeCompare(b.name);
};

export function EventPosters({ posters, today }: { posters: EventPoster[]; today: string }) {
  if (posters.length === 0) return null;
  const sorted = [...posters].sort(byStart(today));
  const isNew = (p: EventPoster) => p.listedOn !== null && daysBetween(p.listedOn, today) < NEW_FOR_DAYS;

  const fresh = sorted.filter(isNew);
  const umbrellas = [...new Map(sorted.flatMap((p) => (p.parent ? [[p.parent.id, p.parent] as const] : []))).values()];
  const rest = sorted.filter((p) => !p.parent);
  const sections = [
    fresh.length > 0 && { id: "posters-new", title: "New this week", posters: fresh, more: `#${EVENTS_LIST_ID}`, badges: false },
    ...umbrellas.map((u) => ({ id: `posters-${u.id}`, title: u.name, posters: sorted.filter((p) => p.parent?.id === u.id), more: `/pr/events?within=${u.id}`, badges: true })),
    rest.length > 0 && { id: "posters-more", title: umbrellas.length ? "More events" : "Coming up", posters: rest, more: `#${EVENTS_LIST_ID}`, badges: true },
  ].filter((s) => s !== false);

  return (
    <div className="flex flex-col gap-12 pt-2 pb-4">
      {sections.map((s, i) => (
        <section key={s.id} aria-labelledby={s.id}>
          <div className="flex items-center justify-between gap-3">
            <h2 id={s.id} className="text-subtitle font-semibold text-foreground">
              {s.title}
            </h2>
            {s.posters.length > ROW_MAX && <ViewAll href={s.more} />}
          </div>
          <div className="mt-4">
            <ScrollRow label={s.title}>
              {s.posters.slice(0, ROW_MAX).map((p, k) => (
                <li key={p.id} className={ROW_CELL} style={{ "--span": aspectOf(p) / POSTER } as CSSProperties}>
                  <PosterCard poster={p} today={today} badge={s.badges && isNew(p) ? "New" : undefined} first={i === 0 && k < 4} />
                </li>
              ))}
            </ScrollRow>
          </div>
        </section>
      ))}
    </div>
  );
}

function PosterCard({ poster: p, today, badge, first }: { poster: EventPoster; today: string; badge?: string; first: boolean }) {
  const on = p.startsOn <= today && (p.endsOn ?? p.startsOn) >= today;
  const when = [on ? "Today" : shortDay(p.startsOn), p.time].filter(Boolean).join(" · ");
  const where = [p.place, p.parent || p.place === p.city ? null : p.city].filter(Boolean).join(", ");
  const line = [where, p.credit].filter(Boolean).join(" · ");
  const body = (
    <>
      <span
        className="relative block overflow-hidden rounded-lg bg-muted transition-[transform,box-shadow] duration-lift ease-glide group-hover:-translate-y-1 group-hover:shadow-card-hover group-focus-visible:-translate-y-1 motion-reduce:translate-y-0!"
        style={{ aspectRatio: aspectOf(p) }}
      >
        <SettleImage
          glide
          src={p.image}
          // Already cut to card size and private: shown as it is (served-sized.ts).
          unoptimized
          alt=""
          fill
          sizes={ROW_SIZES}
          loading={first ? "eager" : undefined}
          fetchPriority={first ? "high" : undefined}
          className="object-cover"
        />
        {badge && <span className="absolute top-2.5 left-2.5 rounded-full bg-card/90 px-2.5 py-1 text-micro font-semibold text-foreground">{badge}</span>}
      </span>
      <span className="truncate text-lead font-semibold">{eventTitle(p.name)}</span>
      <span className="-mt-1.5 truncate text-small text-muted-foreground">{when}</span>
      {line && <span className="-mt-1.5 truncate text-caption text-muted-foreground">{line}</span>}
    </>
  );
  const look = "group flex w-full flex-col gap-2 rounded-lg text-left text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
  if (!p.href) return <div className={look}>{body}</div>;
  return (
    <a href={p.href} target="_blank" rel="noopener noreferrer" aria-label={`${eventTitle(p.name)}, ${when}${where ? `, ${where}` : ""} (opens the event's page)`} className={look}>
      {body}
    </a>
  );
}
