"use client";

import { startTransition, useEffect } from "react";

import { RefreshButton } from "@/components/arc/refresh-button/refresh-button";
import { PlainScreen } from "@/components/nia/plain-screen";

export const RETRY_LABELS = { refresh: "Try again", refreshing: "Trying again" };

// A page that crashed while loading (Ika, 2026-11-29): one line, Try again, and the reference
// that matches Vercel's server log. The error goes to PostHog's error tracking too, so it sits
// beside the session replay that hit it (only once PostHog has started; see analytics.tsx).
export function CrashScreen({ error, retry }: { error: unknown; retry: () => void }) {
  const reference = error instanceof Error && "digest" in error ? String(error.digest ?? "") : "";

  useEffect(() => {
    void import("posthog-js").then(({ default: posthog }) => {
      if (posthog.__loaded) posthog.captureException(error, reference ? { digest: reference } : undefined);
    });
  }, [error, reference]);

  return (
    <PlainScreen
      message="Something went wrong."
      reference={reference || undefined}
      action={
        // The arrows spin a moment first, so the retry reads as one even when the page comes
        // straight back (the screen then goes) or fails again (it settles back to Try again).
        <RefreshButton
          look="quiet"
          confirm={false}
          labels={RETRY_LABELS}
          onRefresh={async () => {
            await new Promise((resolve) => setTimeout(resolve, 500));
            startTransition(() => retry());
          }}
        />
      }
    />
  );
}
