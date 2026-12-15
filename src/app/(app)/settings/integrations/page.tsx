import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { Integrations } from "@/components/settings/integrations";
import { SettingsSkeleton } from "@/components/settings/settings-skeleton";
import { listWorkspaceAi } from "@/features/ai/data";
import { googleStatus } from "@/features/meetings/google-actions";

export const metadata: Metadata = {
  title: "Integrations · Nia OS",
};

export default function Page() {
  return (
    <Suspense fallback={<SettingsSkeleton cards={2} />}>
      <Loaded />
    </Suspense>
  );
}

async function Loaded() {
  // Supabase reads the clock, so this renders per request.
  await connection();
  const [google, workspaces] = await Promise.all([googleStatus(), listWorkspaceAi()]);
  return <Integrations google={google} workspaces={workspaces} />;
}
