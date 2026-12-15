"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { servedSized } from "@/lib/served-sized";
import { sentenceCase } from "@/lib/sentence-case";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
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
        <span className="relative aspect-[19/10] w-full shrink-0 overflow-hidden rounded-xl bg-muted sm:w-48">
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

/** On a Made on Nia page, for reviewers: where it stands and the decision. */
export function ReviewBar({ projectId, title, status }: { projectId: string; title: string; status: SubmissionStatus }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [needReason, setNeedReason] = useState(false);
  const noteRef = useRef<HTMLTextAreaElement>(null);

  const decide = async (approve: boolean) => {
    if (!approve && !note.trim()) {
      setNeedReason(true);
      noteRef.current?.focus();
      return;
    }
    setBusy(true);
    const { error } = await createClient().rpc("review_explore", { pid: projectId, approve, note: note.trim() || null });
    setBusy(false);
    if (error) return void toast.error(error.message);
    toast.success(approve ? `${title} is on Explore` : `${title} declined. The team has your reason.`);
    router.push("/explore/review");
    router.refresh();
  };

  return (
    <section aria-label="Review" className="-mt-6 flex flex-col gap-3 rounded-2xl border border-nia-blue/50 bg-nia-blue/10 p-4">
      <p className="text-sm text-foreground">
        {status === "waiting" ? "Waiting for review. Look through the page, then decide." : status === "approved" ? "On Explore. You can still take it off by declining." : "Declined. You can still approve it."}
      </p>
      <Textarea
        ref={noteRef}
        value={note}
        onChange={(e) => {
          setNote(e.target.value);
          if (e.target.value.trim()) setNeedReason(false);
        }}
        maxLength={500}
        rows={2}
        placeholder="Note for the team (needed when you decline)"
        aria-label="Note for the team"
        aria-invalid={needReason || undefined}
        aria-describedby={needReason ? "review-reason" : undefined}
      />
      {needReason && (
        <p id="review-reason" className="text-caption text-destructive">
          Add a reason so the team knows what to change.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {status !== "approved" && (
          <Button type="button" disabled={busy} onClick={() => void decide(true)}>
            Approve
          </Button>
        )}
        {status !== "declined" && (
          <Button type="button" variant="secondary" disabled={busy} onClick={() => void decide(false)}>
            Decline
          </Button>
        )}
      </div>
    </section>
  );
}
