import "server-only";
import Anthropic from "@anthropic-ai/sdk";

import { AI_PROVIDERS, isAiProvider, type AiModel, type AiProvider } from "@/lib/ai-providers";
import { unseal } from "@/lib/seal";
import { createAdminClient } from "@/lib/supabase/admin";

// Nia's AI runs on each workspace's own account (docs/decisions.md, 2026-12-15): Claude, OpenAI
// or Gemini, through an API key the workspace owner pastes in Settings > Integrations. This file
// is the one place that talks to them: check a key and list its models, and ask for an answer in
// a fixed shape (structured output). Keys are stored sealed in `ai_connections`
// (20261221000000_ai_connections.sql) and only opened here, on the server.

export type AiFailure = { ok: false; message: string };

const name = (p: AiProvider) => AI_PROVIDERS[p].name;

// ——— Models ———

type RawModel = { id: string; name?: string; created?: number; methods?: string[] };

const OPENAI_SKIP = /(audio|realtime|transcribe|tts|image|search|instruct|codex|embedding|moderation|dall-e|whisper|davinci|babbage|\d{4}-\d{2}-\d{2}|-\d{4}$)/;
const GEMINI_SKIP = /(embedding|tts|image|audio|live|aqa|learnlm|gemma|imagen|veo|-exp|computer-use|robotics|transcribe|banana|customtools)/;

const geminiVersion = (id: string) => Number(/gemini-(\d+(?:\.\d+)?)/.exec(id)?.[1] ?? 0);

/** The models worth offering, best first, from what the provider lists for this key. */
export function pickModels(provider: AiProvider, raw: RawModel[]): AiModel[] {
  if (provider === "claude") {
    // Anthropic lists newest first.
    return raw.filter((m) => m.id.startsWith("claude-")).slice(0, 12).map((m) => ({ id: m.id, name: m.name || m.id }));
  }
  if (provider === "openai") {
    return raw
      .filter((m) => /^(gpt-\d|o\d)/.test(m.id) && !OPENAI_SKIP.test(m.id))
      .toSorted((a, b) => (b.created ?? 0) - (a.created ?? 0))
      .slice(0, 12)
      .map((m) => ({ id: m.id, name: m.id }));
  }
  return raw
    .filter((m) => m.id.startsWith("gemini-") && (m.methods ?? []).includes("generateContent") && !GEMINI_SKIP.test(m.id))
    .toSorted((a, b) => geminiVersion(b.id) - geminiVersion(a.id) || Number(a.id.includes("preview")) - Number(b.id.includes("preview")) || a.id.localeCompare(b.id))
    .slice(0, 12)
    .map((m) => ({ id: m.id, name: m.name || m.id }));
}

/** The models to try for a new connection, best first: a strong, everyday one. Gemini starts on
 * Flash-Lite: Google's free tier includes it (Pro needs billing), and under load it answers a
 * meeting in seconds where Flash took minutes (tested 2026-12-16). */
export function modelOrder(provider: AiProvider, models: AiModel[]): string[] {
  const ids = models.map((m) => m.id);
  const first = (tests: ((id: string) => boolean)[]) => [...new Set([...tests.flatMap((t) => ids.filter(t)), ...ids])];
  if (provider === "claude") return first([(id) => /sonnet/.test(id)]);
  if (provider === "openai") return first([(id) => /^gpt-\d+(\.\d+)?$/.test(id), (id) => /^gpt-/.test(id)]);
  return first([(id) => /flash-lite/.test(id) && !/preview/.test(id), (id) => /flash/.test(id) && !/preview/.test(id), (id) => /flash/.test(id)]);
}

/** The model a new connection starts on, before it's tried (the owner can change it). */
export const defaultModel = (provider: AiProvider, models: AiModel[]): string | null => modelOrder(provider, models)[0] ?? null;

/** Asks a model for one tiny answer, to see that this key can use it (a provider lists models a
 * key can't use: retired ones, or ones its plan doesn't include). */
export async function probeModel(provider: AiProvider, key: string, model: string): Promise<{ ok: true } | (AiFailure & { status: number; detail: string })> {
  try {
    const signal = AbortSignal.timeout(20_000);
    let res: Response;
    if (provider === "claude")
      res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        signal,
        headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model, max_tokens: 1, messages: [{ role: "user", content: "Hi" }] }),
      });
    else if (provider === "openai")
      res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        signal,
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model, max_completion_tokens: 64, messages: [{ role: "user", content: "Hi" }] }),
      });
    else
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        signal,
        headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Hi" }] }], generationConfig: { maxOutputTokens: 8 } }),
      });
    if (res.ok) return { ok: true };
    const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    const detail = body.error?.message ?? "";
    return { ...failure(provider, res.status, detail, model), status: res.status, detail };
  } catch {
    return { ok: false, message: `${name(provider)} didn't answer. Try again in a minute.`, status: 0, detail: "" };
  }
}

const noCredit = (detail: string) => /credit balance|billing|insufficient_quota|quota/i.test(detail);
const busy = (status: number, detail: string) => status === 503 || status === 529 || /high demand|overloaded/i.test(detail);

/**
 * The model a new connection starts on: the first in modelOrder that answers. An account with no
 * credit yet still connects (on the first choice), with a warning: the key itself is fine.
 */
export async function pickWorkingModel(provider: AiProvider, key: string, models: AiModel[]): Promise<{ ok: true; model: string; warning?: string } | AiFailure> {
  const order = modelOrder(provider, models).slice(0, 6);
  let last: AiFailure | null = null;
  let creditOnly = true;
  let fallback: string | null = null;
  let busyOne: string | null = null;
  for (const model of order) {
    const tried = await probeModel(provider, key, model);
    if (tried.ok) return { ok: true, model };
    last = tried;
    // Busy now, retired or not included: try the next (a busy one is kept in case all are).
    if (busy(tried.status, tried.detail)) busyOne ??= model;
    else if (noCredit(tried.detail)) fallback ??= model;
    else creditOnly = false;
  }
  if (busyOne) return { ok: true, model: busyOne };
  if (fallback && creditOnly) return { ok: true, model: fallback, warning: `Connected. Add credit to your ${name(provider)} account before using it.` };
  if (fallback) return { ok: true, model: fallback, warning: last?.message };
  return last ?? { ok: false, message: `This ${name(provider)} key can't use any models Nia works with.` };
}

const keyProblem = (p: AiProvider) => `${name(p)} didn't accept that key. Check you copied all of it.`;

/** Checks a key with the provider; its models when it works. */
export async function fetchModels(provider: AiProvider, key: string): Promise<{ ok: true; models: AiModel[] } | AiFailure> {
  let res: Response;
  try {
    const signal = AbortSignal.timeout(15_000);
    if (provider === "claude") res = await fetch("https://api.anthropic.com/v1/models?limit=100", { headers: { "x-api-key": key, "anthropic-version": "2023-06-01" }, signal });
    else if (provider === "openai") res = await fetch("https://api.openai.com/v1/models", { headers: { Authorization: `Bearer ${key}` }, signal });
    else res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000", { headers: { "x-goog-api-key": key }, signal });
  } catch {
    return { ok: false, message: `${name(provider)} didn't answer. Try again in a minute.` };
  }
  if (res.status === 400 || res.status === 401 || res.status === 403) return { ok: false, message: keyProblem(provider) };
  if (!res.ok) return { ok: false, message: `${name(provider)} didn't answer. Try again in a minute.` };
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  let raw: RawModel[] = [];
  if (provider === "gemini") {
    raw = ((body.models as { name: string; displayName?: string; supportedGenerationMethods?: string[] }[]) ?? []).map((m) => ({
      id: m.name.replace(/^models\//, ""),
      name: m.displayName,
      methods: m.supportedGenerationMethods,
    }));
  } else {
    raw = ((body.data as { id: string; display_name?: string; created?: number }[]) ?? []).map((m) => ({ id: m.id, name: m.display_name, created: m.created }));
  }
  const models = pickModels(provider, raw);
  if (!models.length) return { ok: false, message: `This ${name(provider)} key can't use any models Nia works with.` };
  return { ok: true, models };
}

// ——— A workspace's account ———

export type WorkspaceAi = { provider: AiProvider; model: string; key: string };

/** The workspace's AI account with its key opened, or null when none is connected. */
export async function workspaceAi(workspaceId: string): Promise<WorkspaceAi | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin.from("ai_connections").select("provider, model, key_enc").eq("workspace_id", workspaceId).maybeSingle();
  if (!data || !isAiProvider(data.provider)) return null;
  try {
    return { provider: data.provider, model: data.model, key: unseal(data.key_enc) };
  } catch {
    return null;
  }
}

/** For a project's AI buttons: whether its workspace has an account, and whether this person
 * owns the workspace (they can connect one; anyone else is asked to tell the owner). */
export async function projectAi(projectId: string, userId: string): Promise<{ ready: boolean; owner: boolean }> {
  const admin = createAdminClient();
  if (!admin) return { ready: false, owner: false };
  const { data: project } = await admin.from("projects").select("workspace_id, workspaces(owner_id)").eq("id", projectId).maybeSingle();
  if (!project) return { ready: false, owner: false };
  const { data } = await admin.from("ai_connections").select("workspace_id").eq("workspace_id", project.workspace_id).maybeSingle();
  const ws = project.workspaces as unknown as { owner_id: string } | null;
  return { ready: !!data, owner: ws?.owner_id === userId };
}

// ——— Asking for an answer ———

/** A busy provider (503, 529) is asked once more after a short wait. */
async function retryBusy(send: () => Promise<Response>): Promise<Response> {
  const res = await send();
  if (res.status !== 503 && res.status !== 529) return res;
  await new Promise((r) => setTimeout(r, 1500));
  return send();
}

/** Gemini's schema support is narrower: leave out what it may refuse (the answer is checked after). */
function forGemini(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(forGemini);
  if (schema && typeof schema === "object") {
    return Object.fromEntries(Object.entries(schema).filter(([k]) => k !== "additionalProperties").map(([k, v]) => [k, forGemini(v)]));
  }
  return schema;
}

export function failure(provider: AiProvider, status: number, detail: string, model: string): AiFailure {
  if (status === 401 || status === 403) return { ok: false, message: `The workspace's ${name(provider)} key stopped working. The owner can connect it again in Settings > Integrations.` };
  if (busy(status, detail)) return { ok: false, message: `${name(provider)} is busy right now. Try again in a minute.` };
  // Gemini's free tier leaves out some models (Pro) and has a daily limit.
  if (provider === "gemini" && status === 429)
    return { ok: false, message: `${model} isn't in your Gemini free allowance, or today's limit is used up. Pick a Flash model in Settings > Integrations, or turn on billing in Google AI Studio.` };
  // Claude answers 400 "Your credit balance is too low…"; OpenAI 429 insufficient_quota.
  if (noCredit(detail)) return { ok: false, message: `The workspace's ${name(provider)} account has no credit. Add credit to it with ${name(provider)}, then try again.` };
  if (status === 402 || status === 429) return { ok: false, message: `The workspace's ${name(provider)} account is out of credit or busy. Check it, then try again.` };
  if (status === 404 || (status === 400 && /model/i.test(detail))) return { ok: false, message: `${model} isn't available on this ${name(provider)} account (it may have been retired). Pick another model in Settings > Integrations.` };
  return { ok: false, message: `${name(provider)} couldn't answer just now. Try again.` };
}

/**
 * Asks the workspace's AI for a JSON answer matching `schema` (JSON Schema, every field required).
 * The answer still needs checking (zod) by the caller.
 */
export async function generateJson(
  ai: WorkspaceAi,
  { system, prompt, schema, maxTokens = 16000 }: { system: string; prompt: string; schema: Record<string, unknown>; maxTokens?: number },
): Promise<{ ok: true; value: unknown } | AiFailure> {
  const { provider, model, key } = ai;
  const incomplete: AiFailure = { ok: false, message: "The answer came back incomplete. Try again." };
  const tooLong: AiFailure = { ok: false, message: "There was too much to answer in one go. Try again with less." };
  const declined: AiFailure = { ok: false, message: `${name(provider)} declined to answer this one.` };
  let text = "";
  try {
    if (provider === "claude") {
      const response = await new Anthropic({ apiKey: key, timeout: 180_000, maxRetries: 1 }).beta.messages.create({
        model,
        max_tokens: maxTokens,
        output_config: { format: { type: "json_schema", schema } },
        system,
        messages: [{ role: "user", content: prompt }],
      });
      if (response.stop_reason === "refusal") return declined;
      if (response.stop_reason === "max_tokens") return tooLong;
      text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    } else if (provider === "openai") {
      const res = await retryBusy(() => fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(180_000),
        body: JSON.stringify({
          model,
          max_completion_tokens: maxTokens,
          response_format: { type: "json_schema", json_schema: { name: "answer", strict: true, schema } },
          messages: [
            { role: "system", content: system },
            { role: "user", content: prompt },
          ],
        }),
      }));
      const body = (await res.json().catch(() => ({}))) as { error?: { message?: string }; choices?: { finish_reason?: string; message?: { content?: string | null; refusal?: string | null } }[] };
      if (!res.ok) return failure(provider, res.status, body.error?.message ?? "", model);
      const choice = body.choices?.[0];
      if (choice?.message?.refusal) return declined;
      if (choice?.finish_reason === "length") return tooLong;
      text = choice?.message?.content ?? "";
    } else {
      const res = await retryBusy(() => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(180_000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: maxTokens, responseMimeType: "application/json", responseJsonSchema: forGemini(schema) },
        }),
      }));
      const body = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
        promptFeedback?: { blockReason?: string };
        candidates?: { finishReason?: string; content?: { parts?: { text?: string }[] } }[];
      };
      if (!res.ok) return failure(provider, res.status, body.error?.message ?? "", model);
      if (body.promptFeedback?.blockReason) return declined;
      const candidate = body.candidates?.[0];
      if (candidate?.finishReason === "MAX_TOKENS") return tooLong;
      if (candidate?.finishReason === "SAFETY") return declined;
      text = (candidate?.content?.parts ?? []).map((p) => p.text ?? "").join("");
    }
  } catch (e) {
    if (e instanceof Anthropic.APIError) return failure(provider, e.status ?? 0, e.message, model);
    if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) return { ok: false, message: `${name(provider)} took too long to answer. Try again.` };
    if (e instanceof TypeError) return { ok: false, message: `${name(provider)} couldn't be reached. Try again.` };
    throw e;
  }
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return incomplete;
  }
}
