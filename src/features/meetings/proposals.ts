// Suggested changes from a meeting's notes (docs/MEETINGS_SPEC.md, step 2): what Claude proposes,
// shared by the server (propose.ts) and the panel. Each one says where it lands, what it changes
// and the words in the notes it came from; nothing changes until an editor applies it. Reading
// Claude's answer (zod) is in answer.ts, so the project page's code in the browser doesn't carry
// zod (2026-11-24 performance audit).

/** Project details a meeting can change (the same columns Edit details and Details change). */
export const PROJECT_FIELDS = {
  client: "Client",
  agency: "Agency",
  logline: "Logline",
  shoot_start: "First shoot day",
  shoot_end: "Last shoot day",
  due_date: "Due",
} as const;
export type ProjectField = keyof typeof PROJECT_FIELDS;
export const DATE_FIELDS = new Set<ProjectField>(["shoot_start", "shoot_end", "due_date"]);

export type ProposalStatus = "proposed" | "applied" | "dismissed";

// One literal per kind, so TypeScript narrows on `kind`.
type Item = { title: string; dueOn: string | null };
export type Proposal = { id: string; quote: string; status: ProposalStatus } & (
  | ({ kind: "action" } & Item)
  | ({ kind: "milestone" } & Item)
  | { kind: "person"; name: string; role: string; email: string | null }
  | { kind: "project"; field: ProjectField; value: string; was: string }
);

/** The kinds of change a meeting can suggest. */
export const CHANGE_KINDS = ["action", "milestone", "person", "project"] as const;

/** Proposals as saved on the meeting (null: not read yet). Unknown shapes are dropped. */
export function readProposals(value: unknown): Proposal[] | null {
  if (!Array.isArray(value)) return null;
  return value.filter((p): p is Proposal => !!p && typeof p === "object" && typeof (p as Proposal).id === "string" && CHANGE_KINDS.includes((p as Proposal).kind));
}
