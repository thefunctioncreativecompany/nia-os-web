import "server-only";

import { isAiProvider, type AiConnection } from "@/lib/ai-providers";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSession } from "@/lib/supabase/session";

// Settings > Integrations: the workspaces this person is in, each with its AI account (never the
// key). Their own workspace first; "mine" stands in when they don't have one yet.

export type WorkspaceAiRow = { id: string; name: string; owner: boolean; connection: AiConnection | null };

export async function listWorkspaceAi(): Promise<WorkspaceAiRow[]> {
  const { supabase, user } = await getSession();
  if (!user) return [];
  const { data: workspaces } = await supabase.from("workspaces").select("id, name, owner_id, created_at").order("created_at");
  const list = workspaces ?? [];
  const { data: rows } = list.length
    ? await supabase.from("ai_connections").select("workspace_id, provider, model, key_last4, connected_by, updated_at").in("workspace_id", list.map((w) => w.id))
    : { data: [] };
  const by = [...new Set((rows ?? []).map((r) => r.connected_by).filter(Boolean))] as string[];
  // Only names, so whoever connected it shows even when profiles aren't shared between them.
  const admin = createAdminClient();
  const { data: people } = by.length && admin ? await admin.from("profiles").select("id, full_name").in("id", by) : { data: [] };
  const nameOf = new Map((people ?? []).map((p) => [p.id, p.full_name as string]));

  const result: WorkspaceAiRow[] = list.map((w) => {
    const r = (rows ?? []).find((x) => x.workspace_id === w.id);
    return {
      id: w.id,
      name: w.name,
      owner: w.owner_id === user.id,
      connection:
        r && isAiProvider(r.provider)
          ? { workspaceId: w.id, provider: r.provider, model: r.model, last4: r.key_last4, connectedBy: r.connected_by === user.id ? "You" : (r.connected_by && nameOf.get(r.connected_by)) || "A teammate", connectedAt: r.updated_at }
          : null,
    };
  });
  result.sort((a, b) => Number(b.owner) - Number(a.owner));
  if (!result.some((w) => w.owner)) result.unshift({ id: "mine", name: "My workspace", owner: true, connection: null });
  return result;
}
