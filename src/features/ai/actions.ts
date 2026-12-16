"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { fetchModels, pickWorkingModel, probeModel, workspaceAi, type AiFailure } from "@/lib/ai";
import { AI_PROVIDER_IDS, type AiModel } from "@/lib/ai-providers";
import { rowId } from "@/lib/schemas";
import { seal, sealConfigured } from "@/lib/seal";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSession } from "@/lib/supabase/session";

// Connecting a workspace's own AI account (Settings > Integrations). Only the workspace owner
// changes it: checked here as the signed-in person, then written with the server's key, since
// nobody writes `ai_connections` directly (20261221000000_ai_connections.sql).

// Writes need the server's secret key (lib/supabase/admin.ts).
const admin = () => {
  const client = createAdminClient();
  if (!client) throw new Error("SUPABASE_SECRET_KEY isn't set");
  return client;
};

const notOwner: AiFailure = { ok: false, message: "Only the workspace owner can change this." };

// "mine" when the person has no workspace yet: each account gets "My workspace" the first time
// it needs one (my_workspace_id()).
async function ownWorkspace(workspaceId: string) {
  const { supabase, user } = await getSession();
  if (!user) return null;
  if (workspaceId === "mine") {
    const { data, error } = await supabase.rpc("my_workspace_id");
    return error || !data ? null : { workspaceId: data as string, userId: user.id };
  }
  const id = rowId.safeParse(workspaceId);
  if (!id.success) return null;
  const { data } = await supabase.from("workspaces").select("id").eq("id", id.data).eq("owner_id", user.id).maybeSingle();
  return data ? { workspaceId: data.id as string, userId: user.id } : null;
}

const connectInput = z.object({ provider: z.enum(AI_PROVIDER_IDS), key: z.string().trim().min(10).max(400) });

export async function connectAi(workspaceId: string, provider: string, key: string): Promise<{ ok: true; warning?: string } | AiFailure> {
  const input = connectInput.safeParse({ provider, key });
  if (!input.success) return { ok: false, message: "Paste the whole key." };
  const own = await ownWorkspace(workspaceId);
  if (!own) return notOwner;
  if (!sealConfigured()) return { ok: false, message: "Nia can't store keys yet. Try again later." };

  const checked = await fetchModels(input.data.provider, input.data.key);
  if (!checked.ok) return checked;
  // A model this key can really use (providers list retired ones too).
  const picked = await pickWorkingModel(input.data.provider, input.data.key, checked.models);
  if (!picked.ok) return picked;
  const model = picked.model;
  const { error } = await admin()
    .from("ai_connections")
    .upsert({
      workspace_id: own.workspaceId,
      provider: input.data.provider,
      model,
      key_enc: seal(input.data.key),
      key_last4: input.data.key.slice(-4),
      connected_by: own.userId,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  if (error) return { ok: false, message: "The key couldn't be saved. Try again." };
  revalidatePath("/settings/integrations");
  return { ok: true, warning: picked.warning };
}

/** The models the connected key can use, for the owner's picker. */
export async function aiModels(workspaceId: string): Promise<{ ok: true; models: AiModel[] } | AiFailure> {
  const own = await ownWorkspace(workspaceId);
  if (!own) return notOwner;
  const ai = await workspaceAi(own.workspaceId);
  if (!ai) return { ok: false, message: "No AI account is connected." };
  return fetchModels(ai.provider, ai.key);
}

export async function setAiModel(workspaceId: string, model: string): Promise<{ ok: true } | AiFailure> {
  const own = await ownWorkspace(workspaceId);
  if (!own) return notOwner;
  const ai = await workspaceAi(own.workspaceId);
  if (!ai) return { ok: false, message: "No AI account is connected." };
  const listed = await fetchModels(ai.provider, ai.key);
  if (!listed.ok) return listed;
  if (!listed.models.some((m) => m.id === model)) return { ok: false, message: "That model isn't available on this account." };
  // Listed isn't always usable: retired, or not in the account's plan. Busy is fine.
  const tried = await probeModel(ai.provider, ai.key, model);
  if (!tried.ok && !(tried.status === 503 || tried.status === 529)) return { ok: false, message: tried.message };
  const { error } = await admin().from("ai_connections").update({ model, updated_at: new Date().toISOString() }).eq("workspace_id", own.workspaceId);
  if (error) return { ok: false, message: "The model couldn't be changed. Try again." };
  revalidatePath("/settings/integrations");
  return { ok: true };
}

/** Removes the key for good (a secret isn't kept in an archive). */
export async function disconnectAi(workspaceId: string): Promise<{ ok: true } | AiFailure> {
  const own = await ownWorkspace(workspaceId);
  if (!own) return notOwner;
  const { error } = await admin().from("ai_connections").delete().eq("workspace_id", own.workspaceId);
  if (error) return { ok: false, message: "It couldn't be disconnected. Try again." };
  revalidatePath("/settings/integrations");
  return { ok: true };
}
