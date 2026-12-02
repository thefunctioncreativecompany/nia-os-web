import "server-only";

import logos from "./logos.json";

// Organizations' logos (scripts/build-pr-logos.mjs): the website's own icon, saved small in
// public/pr-logos/ and served by Nia. null: the website has none, and the initials stay.
const MAP = logos as Record<string, string | null>;

export function logoFor(domain: string | null | undefined): string | null {
  if (!domain) return null;
  const file = Object.hasOwn(MAP, domain.toLowerCase()) ? MAP[domain.toLowerCase()] : null;
  return file ? `/pr-logos/${file}` : null;
}
