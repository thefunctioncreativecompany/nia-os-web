"use server";

import { getSession } from "@/lib/supabase/session";
import { getContact, getOrganization } from "./data";
import type { ContactDetail, OrganizationDetail } from "./types";

// The right-hand panels load on their own (performance audit, 2026-12-02): opening or closing one
// no longer fetches the whole list again. Each runs as the signed-in person, so the database's
// rules decide what comes back, as for the pages.

export async function loadContact(id: string): Promise<ContactDetail | null> {
  if (typeof id !== "string") return null;
  const { supabase, user } = await getSession();
  if (!user) return null;
  return getContact(supabase, id);
}

export async function loadOrganization(id: string): Promise<OrganizationDetail | null> {
  if (typeof id !== "string") return null;
  const { supabase, user } = await getSession();
  if (!user) return null;
  return getOrganization(supabase, id);
}
