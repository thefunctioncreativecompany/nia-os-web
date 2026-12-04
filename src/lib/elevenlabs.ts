import "server-only";

import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";

// ElevenLabs (voice). Server only: the key never reaches the browser.
// Next.js loads ELEVENLABS_API_KEY from .env.local locally and from
// Vercel → Settings → Environment Variables on the live site.
let client: ElevenLabsClient | undefined;

export function elevenlabs(): ElevenLabsClient {
  if (!process.env.ELEVENLABS_API_KEY) {
    throw new Error("ELEVENLABS_API_KEY is not set");
  }
  client ??= new ElevenLabsClient({ apiKey: process.env.ELEVENLABS_API_KEY });
  return client;
}
