import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => null }));
const { defaultModel, pickModels } = await import("./ai");

describe("AI accounts: which models a key offers", () => {
  it("Claude: keeps Anthropic's newest-first order and starts on Sonnet", () => {
    const models = pickModels("claude", [
      { id: "claude-opus-5-5", name: "Claude Opus 5.5" },
      { id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5" },
      { id: "claude-haiku-5-5", name: "Claude Haiku 5.5" },
    ]);
    expect(models.map((m) => m.id)).toEqual(["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"]);
    expect(defaultModel("claude", models)).toBe("claude-sonnet-5-5");
  });

  it("OpenAI: only chat models, newest first, dated snapshots and audio left out", () => {
    const models = pickModels("openai", [
      { id: "gpt-5", created: 10 },
      { id: "gpt-5.2", created: 30 },
      { id: "gpt-5.2-mini", created: 29 },
      { id: "gpt-5-2025-08-07", created: 11 },
      { id: "gpt-4o-audio-preview", created: 40 },
      { id: "text-embedding-3-large", created: 50 },
      { id: "whisper-1", created: 1 },
    ]);
    expect(models.map((m) => m.id)).toEqual(["gpt-5.2", "gpt-5.2-mini", "gpt-5"]);
    expect(defaultModel("openai", models)).toBe("gpt-5.2");
  });

  it("Gemini: text models that can answer, newest version first, previews after", () => {
    const can = ["generateContent"];
    const models = pickModels("gemini", [
      { id: "gemini-2.5-flash", methods: can },
      { id: "gemini-3-pro-preview", methods: can },
      { id: "gemini-3-pro", methods: can },
      { id: "gemini-embedding-001", methods: ["embedContent"] },
      { id: "gemini-2.5-flash-preview-tts", methods: can },
      { id: "imagen-4.0-generate-001", methods: ["predict"] },
    ]);
    expect(models.map((m) => m.id)).toEqual(["gemini-3-pro", "gemini-3-pro-preview", "gemini-2.5-flash"]);
    // Flash first: Google's free tier includes it, not Pro.
    expect(defaultModel("gemini", models)).toBe("gemini-2.5-flash");
    expect(defaultModel("gemini", [...models, { id: "gemini-2.5-flash-lite", name: "Lite" }])).toBe("gemini-2.5-flash-lite");
  });

  it("tries Gemini's Flash-Lite models first, then Flash", async () => {
    const { modelOrder } = await import("./ai");
    const ids = ["gemini-4-argon", "gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.7-flash", "gemini-3-flash-preview"].map((id) => ({ id, name: id }));
    expect(modelOrder("gemini", ids).slice(0, 4)).toEqual(["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.7-flash", "gemini-3-flash-preview"]);
  });

  it("no models, no default", () => {
    expect(defaultModel("openai", [])).toBeNull();
  });
});

describe("AI accounts: explaining a failed answer", async () => {
  const { failure } = await import("./ai");
  it("says plainly when the account has no credit", () => {
    expect(failure("claude", 400, "Your credit balance is too low to access the Anthropic API.", "claude-sonnet-5-5").message).toContain("has no credit");
    expect(failure("openai", 429, "You exceeded your current quota", "gpt-5.2").message).toContain("has no credit");
  });
  it("explains Gemini's free tier and busy models", () => {
    expect(failure("gemini", 429, "You exceeded your current quota", "gemini-4-carbon").message).toContain("free allowance");
    expect(failure("gemini", 503, "This model is currently experiencing high demand.", "gemini-3.8-flash").message).toContain("busy");
  });
  it("tells a broken key from a missing model", () => {
    expect(failure("gemini", 403, "", "gemini-3-pro").message).toContain("stopped working");
    expect(failure("claude", 404, "", "claude-x").message).toContain("isn't available");
  });
});
