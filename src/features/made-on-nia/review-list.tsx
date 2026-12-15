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
import { Textarea } from "@/components/ui/textarea";
import { madeOnNiaHref, MADE_ON_NIA, type ReviewItem } from "./types";

// The staff review list: projects waiting first, each opening its Explore page as a preview, with
// Approve or Decline and an optional note the team sees in their notifications.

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

function Row({ item }: { item: ReviewItem }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const decide = async (approve: boolean) => {
    setBusy(true);
    const { error } = await createClient().rpc("review_explore", { pid: item.id, approve, note: note.trim() || null });
    setBusy(false);
    if (error) return void toast.error(error.message);
    toast.success(approve ? `${item.title} is on Explore` : `${item.title} declined`);
    router.refresh();
  };
  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3 sm:flex-row sm:items-start">
      <Link href={madeOnNiaHref(item.id)} className="relative aspect-[19/10] w-full shrink-0 overflow-hidden rounded-xl bg-muted sm:w-48">
        {item.cover && <Image src={item.cover} unoptimized={servedSized(item.cover)} alt="" fill sizes="12rem" className="object-cover" />}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <Link href={madeOnNiaHref(item.id)} className="truncate text-sm font-bold text-foreground hover:underline">
            {item.title}
          </Link>
          <span className="text-caption text-muted-foreground">{STATUS[item.status]}</span>
        </div>
        <p className="text-caption text-muted-foreground">
          {[item.team, item.type && sentenceCase(item.type), `${item.finals} final ${item.finals === 1 ? "asset" : "assets"}`].filter(Boolean).join(" · ")}
        </p>
        {item.status === "waiting" && (
          <>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} placeholder="Note for the team (optional)" aria-label={`Note for ${item.title}`} />
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" disabled={busy} onClick={() => void decide(true)}>
                Approve
              </Button>
              <Button type="button" variant="ghost" disabled={busy} onClick={() => void decide(false)}>
                Decline
              </Button>
            </div>
          </>
        )}
      </div>
    </li>
  );
}
