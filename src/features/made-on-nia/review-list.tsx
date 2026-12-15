"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { servedSized } from "@/lib/served-sized";
import { sentenceCase } from "@/lib/sentence-case";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { madeOnNiaHref, MADE_ON_NIA, type ReviewItem, type SubmissionStatus } from "./types";

// The Made on Nia review workflow (Ika, 2026-12-15): a reviewer is told when a project is sent
// (a notification, and Review in the profile menu with how many are waiting), opens it from this
// list, and decides on the project's own Explore page with the bar below: Approve, or Decline
// with a reason the team gets in their notifications.

const STATUS = { waiting: "Waiting", approved: "On Explore", declined: "Declined" } as const;

export function ReviewList({ items }: { items: ReviewItem[] }) {
  const waiting = items.filter((i) => i.status === "waiting");
  const decided = items.filter((i) => i.status !== "waiting");
  return (
    <div className="flex flex-col gap-10">
      <h1 className="text-h2 font-semibold tracking-tight text-foreground">{MADE_ON_NIA} review</h1>
      <section aria-labelledby="waiting" className="flex flex-col gap-4">
        <h2 id="waiting" className="text-subtitle font-semibold text-foreground">
          Waiting <span className="text-micro font-normal text-muted-foreground">{waiting.length}</span>
        </h2>
        {waiting.length === 0 ? <p className="text-sm text-muted-foreground">Nothing waiting.</p> : <ul className="flex flex-col gap-3">{waiting.map((i) => <Row key={i.id} item={i} />)}</ul>}
      </section>
      {decided.length > 0 && (
        <section aria-labelledby="decided" className="flex flex-col gap-4">
          <h2 id="decided" className="text-subtitle font-semibold text-foreground">
            Decided
          </h2>
          <ul className="flex flex-col gap-3">{decided.map((i) => <Row key={i.id} item={i} />)}</ul>
        </section>
      )}
    </div>
  );
}

const sent = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

function Row({ item }: { item: ReviewItem }) {
  return (
    <li>
      <Link
        href={madeOnNiaHref(item.id)}
        className="hover-sweep flex flex-col gap-3 rounded-2xl border border-border bg-card p-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:flex-row sm:items-center"
      >
        <span className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-muted sm:w-48">
          {item.cover && <Image src={item.cover} unoptimized={servedSized(item.cover)} alt="" fill sizes="12rem" className="object-cover" />}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="truncate text-sm font-bold text-foreground">{item.title}</span>
            <span className="text-caption text-muted-foreground">{item.status === "waiting" ? `Sent ${sent(item.submittedAt)}` : STATUS[item.status]}</span>
          </span>
          <span className="text-caption text-muted-foreground">
            {[item.team, item.type && sentenceCase(item.type), `${item.finals} final ${item.finals === 1 ? "asset" : "assets"}`].filter(Boolean).join(" · ")}
          </span>
        </span>
      </Link>
    </li>
  );
}

/** On a Made on Nia page, for reviewers: one slim line with where it stands and the decision
 * (Ika, 2026-12-15: a full panel was too much). Declining (or taking an approved project off
 * Explore) asks for a reason first, in the same line. */
export function ReviewBar({ projectId, title, status }: { projectId: string; title: string; status: SubmissionStatus }) {
  const router = useRouter();
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const decide = async (approve: boolean) => {
    setBusy(true);
    const { error } = await createClient().rpc("review_explore", { pid: projectId, approve, note: approve ? null : reason.trim() });
    setBusy(false);
    if (error) return void toast.error(error.message);
    toast.success(approve ? `${title} is on Explore` : `${title} declined. The team has your reason.`);
    router.push("/explore/review");
    router.refresh();
  };

  return (
    <section aria-label="Review" className="-mt-6 flex w-fit max-w-full flex-wrap items-center gap-x-3 gap-y-2 rounded-full border border-border bg-muted/50 py-1.5 pr-1.5 pl-4">
      {declining ? (
        <form
          className="flex min-w-0 items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (reason.trim()) void decide(false);
          }}
        >
          <Input
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            placeholder="Reason for the team"
            aria-label="Reason for the team"
            className="h-8 w-72 max-w-full min-w-0 rounded-full"
          />
          <Button type="submit" variant="secondary" size="compact" disabled={busy || !reason.trim()}>
            {status === "approved" ? "Take off" : "Decline"}
          </Button>
          <Button type="button" variant="ghost" size="compact" onClick={() => setDeclining(false)}>
            Cancel
          </Button>
        </form>
      ) : (
        <>
          <p className="min-w-0 text-small text-foreground">{status === "waiting" ? "Waiting for review" : status === "approved" ? "On Explore" : "Declined"}</p>
          {status !== "approved" && (
            <Button type="button" size="compact" disabled={busy} onClick={() => void decide(true)}>
              Approve
            </Button>
          )}
          {status !== "declined" && (
            <Button type="button" variant="ghost" size="compact" disabled={busy} onClick={() => setDeclining(true)}>
              {status === "approved" ? "Take off Explore" : "Decline"}
            </Button>
          )}
        </>
      )}
    </section>
  );
}
