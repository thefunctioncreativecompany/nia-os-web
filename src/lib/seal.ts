import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Encrypts what only Nia's server may read before it's stored: Google Calendar refresh keys
// (lib/google.ts) and workspaces' AI keys (lib/ai.ts). AES-256-GCM with GOOGLE_TOKEN_KEY
// (32 random bytes, base64), set in .env.local and Vercel only.

const key = () => {
  const k = Buffer.from(process.env.GOOGLE_TOKEN_KEY ?? "", "base64");
  if (k.length !== 32) throw new Error("GOOGLE_TOKEN_KEY must be 32 bytes, base64");
  return k;
};

export const sealConfigured = () => Buffer.from(process.env.GOOGLE_TOKEN_KEY ?? "", "base64").length === 32;

/** "iv.tag.text", each base64. */
export function seal(text: string, k = key()) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", k, iv);
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((b) => b.toString("base64")).join(".");
}

export function unseal(sealed: string, k = key()) {
  const [iv, tag, body] = sealed.split(".").map((p) => Buffer.from(p, "base64"));
  const decipher = createDecipheriv("aes-256-gcm", k, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
}
