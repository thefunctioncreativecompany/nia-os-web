"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { CompassIcon, GemIcon, LoaderPinwheel, MessageSquareIcon, SettingsIcon, UserRoundIcon } from "lucide-react";
import { toast } from "sonner";

import type { CurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { clearOfflineCopies } from "@/lib/offline-copies";
import { endDesktopNotices } from "@/lib/desktop-notices";
import { forget, keepRemembering, parseAccounts, remember, switchTo } from "@/lib/accounts";
import { UserMenu as ArcUserMenu } from "@/components/arc/user-menu/user-menu";
import { openFeedback } from "@/components/nia/feedback";
import { Skeleton } from "@/components/ui/skeleton";
import { START_PAGE } from "@/lib/start-page";

const subscribe = (fn: () => void) => {
  window.addEventListener("storage", fn);
  return () => window.removeEventListener("storage", fn);
};
const snapshot = () => {
  try {
    return localStorage.getItem("nia-accounts") ?? "[]";
  } catch {
    return "[]";
  }
};

// The account menu behind the avatar (U2, uiarc user-menu): name, email, Profile, Settings,
// Plans, Take the tour (the welcome tour on Home), Send feedback and Log out; a bottom sheet on phones.
// Accounts (Ika, 2026-11-11): the other accounts used on this device, one tap to switch, and "Add
// another account", which keeps this one signed in (src/lib/accounts.ts).
export function UserMenu({ user }: { user: CurrentUser }) {
  const router = useRouter();
  const displayName = user.name || user.email;
  const raw = useSyncExternalStore(subscribe, snapshot, () => "[]");
  const others = useMemo(() => parseAccounts(raw).filter((a) => a.id !== user.id), [raw, user.id]);

  // Made on Nia reviewers (20261220000000_explore_review_workflow.sql) get Review, with how many
  // are waiting; asked when the menu opens, not on every page.
  const [waiting, setWaiting] = useState<number | null>(null);
  const checkReview = (open: boolean) => {
    if (!open) return;
    void createClient()
      .rpc("explore_review_count")
      .then(({ data, error }) => setWaiting(error || typeof data !== "number" ? null : data));
  };

  // Keeps this account's saved sign-in current, so switching back to it later works.
  useEffect(() => keepRemembering(createClient(), user.avatarUrl), [user.avatarUrl]);

  const switchAccount = async (id: string, name: string) => {
    const result = await switchTo(createClient(), id);
    if (result === "expired") return void toast.error(`${name} was signed out. Log in to add it again.`);
    router.push(START_PAGE);
    router.refresh();
  };

  return (
    <ArcUserMenu
      user={{ name: displayName, email: user.email, avatarSrc: user.avatarUrl ?? undefined }}
      // Avatar only (Ika, 2026-11-08, navbar decision 6): the tabs carry their names, and the search gets the room.
      showName={false}
      showTheme={false}
      onOpenChange={checkReview}
      // Accounts (Ika, 2026-11-11, from her reference): one section listing this account ticked, the
      // others on this device to switch to, and Add another account; not separate menu rows.
      accounts={{
        others: others.map((a) => ({ id: a.id, name: a.name || a.email, email: a.email, avatarSrc: a.avatar ?? undefined, onSelect: () => void switchAccount(a.id, a.name || a.email) })),
        onAdd: async () => {
          remember((await createClient().auth.getSession()).data.session, user.avatarUrl);
          router.push("/login?add=1");
        },
      }}
      items={[
        { label: "Profile", icon: <UserRoundIcon size={16} />, onSelect: () => router.push("/settings/profile") },
        { label: "Settings", icon: <SettingsIcon size={16} />, onSelect: () => router.push("/settings/general") },
        { label: "Plans", icon: <GemIcon size={16} />, onSelect: () => router.push("/plans") },
        ...(waiting !== null ? [{ label: waiting ? `Review (${waiting} waiting)` : "Review", icon: <LoaderPinwheel size={16} />, onSelect: () => router.push("/explore/review") }] : []),
        { label: "Take the tour", icon: <CompassIcon size={16} />, onSelect: () => router.push("/home?tour=1") },
        { label: "Send feedback", icon: <MessageSquareIcon size={16} />, onSelect: openFeedback },
      ]}
      onSignOut={async () => {
        // Only this account: the others saved on this device stay signed in.
        forget(user.id);
        // Notices for this account stop reaching this computer (needs the sign-in, so first).
        await endDesktopNotices();
        await Promise.all([createClient().auth.signOut({ scope: "local" }), clearOfflineCopies()]);
        router.push("/login");
        router.refresh();
      }}
    />
  );
}

export function UserMenuSkeleton() {
  return (
    <Skeleton className="size-9 rounded-full" />
  );
}
