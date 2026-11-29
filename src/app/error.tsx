"use client";

import { CrashScreen } from "@/components/nia/crash-screen";

// A crash outside the signed-in app (log in, share links, onboarding).
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="flex min-h-svh flex-col bg-background">
      <CrashScreen error={error} retry={retry} />
    </main>
  );
}
