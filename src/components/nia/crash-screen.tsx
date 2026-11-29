"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { PlainScreen, plainActionClass } from "@/components/nia/plain-screen";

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
        <Button type="button" variant="link" size="sm" className={plainActionClass} onClick={() => retry()}>
          Try again
        </Button>
      }
    />
  );
}
