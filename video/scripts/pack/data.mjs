// Setup and cleanup for the review pack, as test account 2 (supabase-js with the publishable key,
// so the database's own rules apply). Run from video/scripts/pack:
//   node data.mjs portfolio   the test portfolio named, emptied, the extra ones removed
//   node data.mjs cleanup     the workflow project and repeat comments removed (soft deletes)
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(path.resolve(import.meta.dirname, "../../../package.json"));
const { createClient } = require("@supabase/supabase-js");
const env = Object.fromEntries(
  fs.readFileSync(path.resolve(import.meta.dirname, "../../../.env.local"), "utf8").split("\n").filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^"|"$/g, "")]),
);
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
const { error: authError } = await sb.auth.signInWithPassword({ email: env.TEST_USER2_EMAIL, password: env.TEST_USER2_PASSWORD });
if (authError) throw authError;

const PORTFOLIO = "8b98fa7e-41f8-4bf8-be3a-34376ca560c4";
const P = "96b9ce83-7974-446a-bae8-8eafb37ec37f";
const STATE = path.resolve(import.meta.dirname, "../../out/review-pack/.state.json");
const now = new Date().toISOString();
const check = ({ error }, what) => { if (error) throw new Error(`${what}: ${error.message}`); };

if (process.argv[2] === "portfolio") {
  // The extra test portfolios can't be removed: the beta's rules refuse a member's soft delete
  // (the editor's Delete hits the same wall). The clip opens the editor directly instead.
  check(await sb.from("portfolios").update({ title: "Selected work", updated_at: now }).eq("id", PORTFOLIO), "name portfolio");
  check(await sb.from("portfolio_projects").delete().eq("portfolio_id", PORTFOLIO), "empty portfolio");
  console.log("portfolio ready");
}

if (process.argv[2] === "cleanup") {
  const state = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, "utf8")) : {};
  const id = state.workflowProject?.split("/").pop();
  if (id) {
    check(await sb.rpc("soft_delete_project", { pid: id }), "remove workflow project");
    console.log("removed project", id);
  }
  // Keep one copy of the clip's comment.
  const { data: comments, error } = await sb.rpc("list_comments", { pid: P });
  if (error) throw error;
  const mine = (comments ?? []).filter((c) => (c.body ?? "").startsWith("Can we lock the showroom")).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  for (const cm of mine.slice(1)) {
    check(await sb.rpc("remove_comment", { cid: cm.id }), "remove repeat comment");
    console.log("removed repeat comment", cm.id);
  }
}
