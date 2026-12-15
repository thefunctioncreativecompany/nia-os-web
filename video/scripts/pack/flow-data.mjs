// Sample content for the pack's Flow project (test account 2, 2026-12-15): folders for its final
// assets and references, a gear list and its gallery link. Safe to run twice (skips what exists).
// Run from video/scripts/pack: node flow-data.mjs
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire("/Users/ikanyengrammutla/Developer/nia-os-web/package.json");
const { createClient } = require("@supabase/supabase-js");
const env = Object.fromEntries(fs.readFileSync("/Users/ikanyengrammutla/Developer/nia-os-web/.env.local", "utf8").split("\n").filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]));
export const FLOW = "1f025de5-4b8e-4649-b14c-d172efc5cc6b";
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
const { data: auth, error: signIn } = await db.auth.signInWithPassword({ email: env.TEST_USER2_EMAIL, password: env.TEST_USER2_PASSWORD });
if (signIn) throw signIn;
const me = auth.user.id;
const ok = (r, what) => { if (r.error) throw new Error(`${what}: ${r.error.message}`); return r.data; };

const files = ok(await db.from("project_files").select("id, name, tag, folder_id, final_folder_id").eq("project_id", FLOW).is("deleted_at", null).order("created_at"), "files");
const folders = ok(await db.from("project_reference_folders").select("id, name, scope").eq("project_id", FLOW).is("deleted_at", null), "folders");
const folder = async (name, scope, position) => folders.find((f) => f.name === name && f.scope === scope)?.id ?? ok(await db.from("project_reference_folders").insert({ project_id: FLOW, name, scope, position, created_by: me }).select("id").single(), name).id;
const fill = async (column, id, list) => { const ids = list.filter((f) => !f[column]).map((f) => f.id); if (ids.length) ok(await db.from("project_files").update({ [column]: id }).in("id", ids).select("id"), "move"); return ids.length; };

const finals = files.filter((f) => f.tag === "final");
const refs = files.filter((f) => f.tag === "reference");
const selects = await folder("Selects", "final", 0);
const portraits = await folder("Portraits", "final", 1);
console.log("final folders:", await fill("final_folder_id", selects, finals.slice(0, 4)), "+", await fill("final_folder_id", portraits, finals.slice(4, 6)), "moved (one left unsorted)");
const lighting = await folder("Lighting", "references", 0);
const wardrobe = await folder("Wardrobe", "references", 1);
const location = await folder("Location", "references", 2);
console.log("reference folders:", await fill("folder_id", lighting, refs.slice(0, 8)), "+", await fill("folder_id", wardrobe, refs.slice(8, 16)), "+", await fill("folder_id", location, refs.slice(16, 22)), "moved");

const gear = ok(await db.from("project_gear").select("id").eq("project_id", FLOW).is("deleted_at", null), "gear");
if (!gear.length) {
  const picks = [["sony-fx3", "Sony FX3", 2], ["sony-fe-24-70mm-f2-8-gm", "Sony FE 24-70mm f2.8 GM", 1], ["sigma-85mm-f1-4-art-lens", "Sigma 85mm f1.4 Art Lens", 1], ["aputure-ls-600x-pro", "Aputure LS 600x Pro", 2], ["aputure-ls-c300d-ii", "Aputure LS C300d II", 1], ["manfrotto-055-tripod-legs", "Manfrotto 055 Tripod Legs", 2], ["pag-pl150-v-mount-battery", "PAG PL150 V-Mount Battery", 4]];
  const res = ok(await db.rpc("add_project_gear", { p_project_id: FLOW, p_picks: picks.map(([catalogId, name, quantity]) => ({ gearId: null, catalogId, name, department: null, quantity })) }), "gear");
  console.log("gear added:", res.added);
} else console.log("gear already there:", gear.length);

// The view-only project link, so Share opens its row of actions (people, copy, email).
ok(await db.rpc("set_project_link", { pid: FLOW, enabled: true }), "project link");
const token = ok(await db.rpc("set_gallery_link", { pid: FLOW, enabled: true }), "gallery link");
fs.writeFileSync(new URL("./.flow-gallery", import.meta.url), String(token));
console.log("gallery link on");
