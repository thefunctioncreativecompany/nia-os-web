"use client";

import { CrashScreen } from "@/components/nia/crash-screen";

// A signed-in page that crashed: the navbar stays, so there's a way out besides Try again.
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return <CrashScreen error={error} retry={retry} />;
}
