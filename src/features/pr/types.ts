import type { EventDetails } from "./event-details";

// NiaPR: what the PR screens show (20261130000000_pr_directory.sql). Shared by the server loaders
// (data.ts) and the client screens, so nothing here reads the database.

export type OrgKind = "outlet" | "agency" | "brand" | "studio" | "platform" | "broadcaster" | "label" | "festival" | "venue" | "organizer" | "other";
export type EventCategory =
  | "film_tv" | "music" | "fashion" | "art_design" | "tech" | "business" | "culture" | "sports" | "awards" | "festival" | "media_industry" | "entertainment" | "holiday_awareness";
export type LeadKind = "interview" | "release" | "screening" | "trailer" | "talent_call" | "activation" | "award" | "other";
export type LeadStatus = "dated" | "out_now" | "available" | "upcoming" | "in_production" | "tbd";

export type ContactRow = {
  id: string;
  name: string;
  desk: boolean;
  title: string | null;
  organization: { id: string; name: string; kind: OrgKind } | null;
  email: string | null;
  /** The first phone number, for the row's Call and Text buttons. */
  phone: string | null;
  website: string | null;
  flags: string[];
};

export type ContactDetail = ContactRow & {
  notes: string | null;
  origin: string | null;
  channels: { kind: "email" | "phone" | "website" | "form" | "instagram" | "other"; value: string; label: string | null; flag: string | null }[];
  events: { id: string; name: string; startsOn: string | null }[];
  leads: { id: string; title: string; date: string | null }[];
};

export type OrganizationRow = {
  id: string;
  name: string;
  kind: OrgKind;
  website: string | null;
  city: string | null;
  description: string | null;
  contacts: number;
  /** Explore's public list rather than the licensed directory. */
  fromExplore: boolean;
};

export type EventRow = {
  id: string;
  name: string;
  type: string | null;
  category: EventCategory | null;
  startsOn: string | null;
  endsOn: string | null;
  time: string | null;
  dateStatus: "confirmed" | "tbd" | "tba" | "not_published" | "to_confirm";
  place: string | null;
  city: string | null;
  disclosure: "public" | "on_rsvp" | "on_approval" | "hidden" | "online";
  cost: string | null;
  tags: string[];
  rsvpUrl: string | null;
  rsvpStatus: "open" | "closed" | "invite_only" | "apply" | "waitlist" | null;
  talent: string | null;
  /** About, Contacts and links, tidied (event-details.ts): nothing the panel already shows twice. */
  details: EventDetails;
  parent: { id: string; name: string } | null;
  children: number;
  deadlines: { kind: string; dueAt: string }[];
  /** Its poster, as a link that lasts an hour (P1.6); null without one. */
  image: string | null;
  /** The poster's width ÷ height. */
  aspect: number | null;
  /** "Poster: TMDB" for film posters. */
  credit: string | null;
};

/** An upcoming directory event with its poster (P1.6), for the poster rows on Events. */
export type EventPoster = {
  id: string;
  name: string;
  startsOn: string;
  endsOn: string | null;
  time: string | null;
  /** Minutes after midnight it starts, from `time` (1440 when unknown): orders a day. */
  start: number;
  /** Never an address shared only on RSVP or approval. */
  place: string | null;
  city: string | null;
  href: string | null;
  /** A short-lived private link to the card-size picture. */
  image: string;
  /** width ÷ height. */
  aspect: number;
  credit: string | null;
  /** The day it went into the directory. */
  listedOn: string | null;
  /** The umbrella it belongs to (Miami Art Week). */
  parent: { id: string; name: string } | null;
};

export type LeadRow = {
  id: string;
  title: string;
  category: string | null;
  kind: LeadKind;
  status: LeadStatus;
  date: string | null;
  dateText: string | null;
  summary: string | null;
  materialsUrl: string | null;
  contactText: string | null;
};

export type OrganizationDetail = {
  id: string;
  name: string;
  kind: OrgKind;
  description: string | null;
  website: string | null;
  phone: string | null;
  address: string | null;
  /** City, region and country, as one line. */
  based: string | null;
  origin: string | null;
  contacts: { id: string; name: string; title: string | null; desk: boolean; email: string | null; phone: string | null }[];
  /** Reviews and articles it wrote for titles on Explore (their press kits). */
  press: PressMention[];
};

/** A review or article an outlet wrote, from an Explore press kit. */
export type PressMention = { outlet: string; title: string; href: string; about: string; aboutHref: string | null; year: number | null; review: boolean };

export type PressKitRow = {
  slug: string;
  title: string;
  meta: string;
  image: string | null;
  href: string;
  reviews: number;
  articles: number;
  videos: number;
  outlets: string[];
};

/** Whether the PR tables exist yet, and whether this person reads the licensed directory. */
export type PrAccess = { ready: boolean; directory: boolean };
