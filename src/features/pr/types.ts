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
  summary: string | null;
  contactText: string | null;
  parent: { id: string; name: string } | null;
  children: number;
  deadlines: { kind: string; dueAt: string }[];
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

/** Whether the PR tables exist yet, and whether this person reads the licensed directory. */
export type PrAccess = { ready: boolean; directory: boolean };
