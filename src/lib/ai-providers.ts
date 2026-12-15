// The AI accounts a workspace can connect (Settings > Integrations; docs/decisions.md 2026-12-15).
// Safe for the browser: names and where to get a key, nothing secret.

export const AI_PROVIDER_IDS = ["claude", "openai", "gemini"] as const;
export type AiProvider = (typeof AI_PROVIDER_IDS)[number];

export const AI_PROVIDERS: Record<AiProvider, { name: string; keyLabel: string; placeholder: string; help: string; keyUrl: string }> = {
  claude: {
    name: "Claude",
    keyLabel: "Claude API key",
    placeholder: "sk-ant-…",
    help: "From the Claude Console. Pro and Max plans can't connect.",
    keyUrl: "https://console.anthropic.com/settings/keys",
  },
  openai: {
    name: "OpenAI",
    keyLabel: "OpenAI API key",
    placeholder: "sk-…",
    help: "From the OpenAI platform. A ChatGPT plan isn't a key.",
    keyUrl: "https://platform.openai.com/api-keys",
  },
  gemini: {
    name: "Gemini",
    keyLabel: "Gemini API key",
    placeholder: "AIza…",
    help: "From Google AI Studio.",
    keyUrl: "https://aistudio.google.com/app/apikey",
  },
};

export const isAiProvider = (v: unknown): v is AiProvider => typeof v === "string" && (AI_PROVIDER_IDS as readonly string[]).includes(v);

export type AiModel = { id: string; name: string };

/** What Settings shows about a workspace's AI account (never the key). */
export type AiConnection = {
  workspaceId: string;
  provider: AiProvider;
  model: string;
  last4: string;
  connectedBy: string;
  connectedAt: string;
};
