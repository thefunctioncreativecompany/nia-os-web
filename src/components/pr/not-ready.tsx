import { Database } from "lucide-react";

import { EmptyState } from "@/components/nia/empty-state";
import { NotYet } from "@/components/nia/not-yet";

// Shown until the PR tables exist (supabase/migrations/20261130000000_pr_directory.sql, then
// scripts/seed-pr-directory.mjs).
export function PrNotReady() {
  return (
    <EmptyState
      icon={Database}
      message="PR's directory isn't loaded yet."
      action={<NotYet>Opens once the PR database step is run.</NotYet>}
    />
  );
}
