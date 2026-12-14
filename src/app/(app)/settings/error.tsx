"use client";

import { startTransition } from "react";

import { RefreshButton } from "@/components/arc/refresh-button/refresh-button";
import { RETRY_LABELS } from "@/components/nia/crash-screen";

// Shown when a settings tab can't load its data (e.g. the database isn't set up).
export default function SettingsError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-lg border border-border p-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-base leading-normal font-bold text-foreground">
          We couldn&apos;t load these settings
        </h2>
        <p className="text-small leading-normal text-muted-foreground">{error.message}</p>
      </div>
      <RefreshButton
        confirm={false}
        labels={RETRY_LABELS}
        onRefresh={async () => {
          await new Promise((resolve) => setTimeout(resolve, 500));
          startTransition(() => retry());
        }}
      />
    </div>
  );
}
