import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheLife: () => {} }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => null }));

const { linkExpiry } = await import("./file-links");

const token = (payload: object) => `x.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.y`;

describe("linkExpiry", () => {
  it("reads when a signed link runs out", () => {
    expect(linkExpiry(`https://a.supabase.co/storage/v1/object/sign/b/p.jpg?token=${token({ exp: 2000000000 })}`)).toBe(2000000000 * 1000);
  });
  it("gives 0 for a link it can't read", () => {
    expect(linkExpiry("https://a.supabase.co/x.jpg")).toBe(0);
    expect(linkExpiry("not a link")).toBe(0);
    expect(linkExpiry(`https://a.co/x?token=${token({})}`)).toBe(0);
  });
});
