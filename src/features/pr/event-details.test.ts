import { describe, expect, it } from "vitest";

import { eventDetails } from "./event-details";

const base = { summary: null, contactText: null, talent: null, tags: [], cost: null, time: null, venueName: null, address: null, city: null, rsvpUrl: null };

describe("eventDetails", () => {
  it("drops what an imported About only repeats: venue, price, tags and the link", () => {
    const url = "https://www.artbasel.com/events/detail/123207/Conversations-Artists";
    const d = eventDetails({
      ...base,
      summary: `Art Basel | Miami Beach Convention Center, 1901 Convention Center Drive, Miami Beach | Free | Conference, Art, Panel/Talk | ${url}`,
      contactText: url.replace("https://", ""),
      tags: ["Conference", "Art", "Panel/Talk"],
      cost: "Free",
      venueName: "Miami Beach Convention Center",
      rsvpUrl: url,
    });
    expect(d.about).toBe("Art Basel");
    expect(d.contacts).toBeNull();
    expect(d.links).toEqual([{ href: url, label: "Event page" }]);
  });

  it("keeps a real description and pairs a desk with its email", () => {
    const d = eventDetails({ ...base, summary: "20th anniversary screening and Q&A", contactText: "American Cinematheque | publicity@americancinematheque.com" });
    expect(d.about).toBe("20th anniversary screening and Q&A");
    expect(d.contacts).toEqual({ people: ["American Cinematheque"], emails: ["publicity@americancinematheque.com"], links: [], note: null });
  });

  it("doesn't repeat a contact in About", () => {
    const d = eventDetails({ ...base, summary: "Stephanie Goodell - Break White Light | stephanie@breakwhitelight.com | Los Angeles", contactText: "Stephanie Goodell - Break White Light | stephanie@breakwhitelight.com", city: "Los Angeles" });
    expect(d.about).toBeNull();
    expect(d.contacts?.people).toEqual(["Stephanie Goodell - Break White Light"]);
  });

  it("splits several desks and keeps what's written beside the emails", () => {
    const d = eventDetails({ ...base, contactText: "Break White Light (TV Academy press); NATAS - Smithhouse Strategy | emmys2026@breakwhitelight.com; natas@smithhousestrategy.com (older desk: emmys2025@breakwhitelight.com)" });
    expect(d.contacts?.people).toEqual(["Break White Light (TV Academy press)", "NATAS - Smithhouse Strategy"]);
    expect(d.contacts?.emails).toEqual(["emmys2026@breakwhitelight.com", "natas@smithhousestrategy.com", "emmys2025@breakwhitelight.com"]);
    expect(d.contacts?.note).toBe("older desk");
  });

  it("moves a bare web address to the contact's links and drops times and venues", () => {
    const d = eventDetails({
      ...base,
      summary: "7:00 PM | Live Nation | livenation.com/pressrequests | Belasco Theater, 1050 S. Hill Street, Los Angeles",
      contactText: "Live Nation | livenation.com/pressrequests",
      time: "7:00 PM",
      venueName: "Belasco Theater",
      address: "1050 S. Hill Street, Los Angeles",
    });
    expect(d.about).toBeNull();
    expect(d.contacts?.links).toEqual([{ href: "https://livenation.com/pressrequests", label: "livenation.com" }]);
    expect(d.links).toEqual([]);
  });

  it("never shows an address shared only on RSVP, even when About had it", () => {
    const d = eventDetails({ ...base, summary: "Rooftop dinner | 1 Hotel South Beach 2341 Collins Ave, Miami Beach", venueName: "1 Hotel South Beach", address: "2341 Collins Ave, Miami Beach" });
    expect(d.about).toBe("Rooftop dinner");
  });
});
