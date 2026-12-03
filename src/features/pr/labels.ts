import type { EventCategory, EventRow, LeadKind, LeadStatus, OrgKind } from "./types";

// The words the PR screens show for the database's lists, in sentence case.

export const ORG_KIND: Record<OrgKind, string> = {
  outlet: "Outlet",
  agency: "PR agency",
  brand: "Brand",
  studio: "Studio",
  platform: "Platform",
  broadcaster: "Broadcaster",
  label: "Label",
  festival: "Festival",
  venue: "Venue",
  organizer: "Organizer",
  other: "Other",
};

export const EVENT_CATEGORY: Record<EventCategory, string> = {
  film_tv: "Film & TV",
  music: "Music",
  fashion: "Fashion",
  art_design: "Art & design",
  tech: "Tech",
  business: "Business",
  culture: "Culture",
  sports: "Sports",
  awards: "Awards",
  festival: "Festivals",
  media_industry: "Media & PR",
  entertainment: "Entertainment",
  holiday_awareness: "Holidays & awareness days",
};

export const LEAD_KIND: Record<LeadKind, string> = {
  interview: "Interview",
  release: "Release",
  screening: "Screening",
  trailer: "Trailer",
  talent_call: "Talent call",
  activation: "Activation",
  award: "Awards",
  other: "Other",
};

export const LEAD_STATUS: Record<LeadStatus, string> = {
  dated: "Dated",
  out_now: "Out now",
  available: "Available",
  upcoming: "Upcoming",
  in_production: "In production",
  tbd: "Date to come",
};

export const RSVP_STATUS: Record<NonNullable<EventRow["rsvpStatus"]>, string> = {
  open: "RSVP open",
  closed: "RSVPs closed",
  invite_only: "Invitation only",
  apply: "Apply",
  waitlist: "Waitlist",
};

export const DISCLOSURE: Record<EventRow["disclosure"], string | null> = {
  public: null,
  online: "Online",
  on_rsvp: "Address on RSVP",
  on_approval: "Address after approval",
  hidden: "Address not shared",
};

export const FLAG: Record<string, string> = {
  malformed_email: "Check the address",
  possible_duplicate: "Possible duplicate",
};

/** "Dec 4" or "Dec 4–6" or "Nov 30 – Dec 6" (dates as YYYY-MM-DD, read as calendar days). */
export function dayRange(start: string | null, end: string | null): string {
  if (!start) return "Date to come";
  const fmt = (d: string, withMonth = true) => {
    const [, m, day] = d.split("-").map(Number);
    const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1];
    return withMonth ? `${month} ${day}` : String(day);
  };
  if (!end || end === start) return fmt(start);
  return start.slice(0, 7) === end.slice(0, 7) ? `${fmt(start)}–${fmt(end, false)}` : `${fmt(start)} – ${fmt(end)}`;
}

/** "December 2026" for a YYYY-MM-DD date. */
export function monthLabel(date: string): string {
  const [y, m] = date.split("-").map(Number);
  return `${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m - 1]} ${y}`;
}

/** Where a poster row's View all lands on Events: the events under the rows. */
export const EVENTS_LIST_ID = "all-events";

/** Acronyms that stay in capitals; so do words without a vowel (MPTF, LVMH). */
const KEEP_CAPS = new Set(["VIP", "ICA", "AFI", "ACE", "BET", "ABC", "HBO", "NBA", "USA", "NYC", "DJ", "AI", "LA", "TV", "KIIS"]);

/** An event's name as shown: names stored in capitals ("DUNE: PART THREE Premiere") in normal
 * case (Ika: no all-caps copy), acronyms kept. The stored name doesn't change. */
export function eventTitle(name: string): string {
  return name
    .replace(/[A-Z][A-Z'’]{2,}/g, (w) => (KEEP_CAPS.has(w) || !/[AEIOU]/.test(w) ? w : w[0] + w.slice(1).toLowerCase()))
    .replace(/\b(IS|IN|OF|AT|ON|TO|BY|AN|OR|UP)\b/g, (w) => w[0] + w[1].toLowerCase());
}
