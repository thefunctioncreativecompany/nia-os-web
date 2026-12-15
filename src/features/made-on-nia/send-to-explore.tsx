"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { cleanLinks } from "./links";
import { madeOnNiaHref, madeOnNiaPreviewHref, MADE_ON_NIA, type Link as LinkRow, type Submission } from "./types";

// Made on Nia, from the project's Share pop-up (owner only): send the project to Explore with its
// press and video links, see where it stands, take it off. Nia staff approve it before it shows
// (20261217000000_made_on_nia.sql). Hidden until that migration is run.

const STATUS_TEXT = {
  waiting: "In review. It shows on Explore once Nia approves it.",
  approved: "On Explore, in Made on Nia.",
  declined: "Not added this time.",
} as const;

export function ExploreSection({ projectId, heading = true }: { projectId: string; heading?: boolean }) {
  // undefined: loading (or the migration isn't run: stays hidden); null: never sent.
  const [submission, setSubmission] = useState<Submission | undefined>(undefined);
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const { data, error } = await createClient().rpc("explore_submission", { pid: projectId });
    if (error) return;
    const row = (data as { status: "waiting" | "approved" | "declined"; note: string | null; press: LinkRow[]; videos: LinkRow[] }[] | null)?.[0];
    setSubmission(row ? { status: row.status, note: row.note, press: row.press ?? [], videos: row.videos ?? [] } : null);
  };
  useEffect(() => {
    let live = true;
    createClient()
      .rpc("explore_submission", { pid: projectId })
      .then(({ data, error }) => {
        if (!live || error) return;
        const row = (data as { status: "waiting" | "approved" | "declined"; note: string | null; press: LinkRow[]; videos: LinkRow[] }[] | null)?.[0];
        setSubmission(row ? { status: row.status, note: row.note, press: row.press ?? [], videos: row.videos ?? [] } : null);
      });
    return () => {
      live = false;
    };
  }, [projectId]);

  const withdraw = async () => {
    setBusy(true);
    const { error } = await createClient().rpc("withdraw_from_explore", { pid: projectId });
    setBusy(false);
    if (error) return void toast.error(error.message);
    toast.success(submission?.status === "approved" ? "Taken off Explore." : "Taken out of review.");
    setSubmission(null);
  };

  if (submission === undefined) return null;
  return (
    <section className="flex flex-col gap-3">
      <div className={cn("flex items-center gap-3", heading ? "justify-between" : "justify-end empty:hidden")}>
        {heading && <h3 className="text-small leading-normal font-bold text-muted-foreground">Explore</h3>}
        <Link href={madeOnNiaHref(projectId)} className="text-caption font-semibold text-foreground hover:underline">
          {submission?.status === "approved" ? "View on Explore" : "Preview"}
        </Link>
      </div>
      {submission ? (
        <>
          <p className="text-small text-muted-foreground">{STATUS_TEXT[submission.status]}</p>
          {submission.note && <p className="rounded-lg border border-border bg-nia-surface p-3 text-small text-foreground">{submission.note}</p>}
          <div className="flex flex-wrap gap-2">
            {/* In review, the owner can still change what reviewers see; it stays in review. */}
            <Button type="button" variant="secondary" size="compact" disabled={busy} onClick={() => setSending(true)}>
              {submission.status === "waiting" ? "Edit" : "Send again"}
            </Button>
            <Button type="button" variant="ghost" size="compact" disabled={busy} onClick={() => void withdraw()}>
              {submission.status === "approved" ? "Take off Explore" : submission.status === "waiting" ? "Withdraw" : "Clear"}
            </Button>
          </div>
        </>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <p className="text-small text-muted-foreground">Show it in {MADE_ON_NIA}, after Nia reviews it.</p>
          <Button type="button" variant="secondary" size="compact" onClick={() => setSending(true)}>
            Send to Explore
          </Button>
        </div>
      )}
      <SendDialog
        // Fresh from what's saved each time it opens.
        key={sending ? "open" : "closed"}
        projectId={projectId}
        open={sending}
        onOpenChange={setSending}
        initial={submission ?? null}
        onSent={() => {
          setSending(false);
          void load();
        }}
      />
    </section>
  );
}

/** The Explore icon in the project's Share row (owner only): sends a project that hasn't been sent
 * straight to the form; otherwise shows where it stands, with the same choices as in Share. */
export function ExploreDialog({ projectId, open, onOpenChange }: { projectId: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  // undefined: loading; null: never sent.
  const [submission, setSubmission] = useState<Submission | undefined>(undefined);
  useEffect(() => {
    if (!open) return;
    let live = true;
    createClient()
      .rpc("explore_submission", { pid: projectId })
      .then(({ data, error }) => {
        if (!live) return;
        if (error) {
          toast.error(error.message);
          onOpenChange(false);
          return;
        }
        const row = (data as { status: "waiting" | "approved" | "declined"; note: string | null; press: LinkRow[]; videos: LinkRow[] }[] | null)?.[0];
        setSubmission(row ? { status: row.status, note: row.note, press: row.press ?? [], videos: row.videos ?? [] } : null);
      });
    return () => {
      live = false;
      setSubmission(undefined);
    };
  }, [open, projectId, onOpenChange]);

  if (!open || submission === undefined) return null;
  if (submission === null) return <SendDialog projectId={projectId} open onOpenChange={onOpenChange} initial={null} onSent={() => onOpenChange(false)} />;
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="flex flex-col gap-4 sm:max-w-110">
        <DialogTitle className="text-subtitle font-bold">{MADE_ON_NIA}</DialogTitle>
        <DialogDescription className="sr-only">Where this project stands on Explore.</DialogDescription>
        <ExploreSection projectId={projectId} heading={false} />
      </DialogContent>
    </Dialog>
  );
}

function SendDialog({ projectId, open, onOpenChange, initial, onSent }: { projectId: string; open: boolean; onOpenChange: (open: boolean) => void; initial: Submission; onSent: () => void }) {
  const [press, setPress] = useState<LinkRow[]>(initial?.press ?? []);
  const [videos, setVideos] = useState<LinkRow[]>(initial?.videos ?? []);
  const [busy, setBusy] = useState(false);
  const editing = initial?.status === "waiting";

  const send = async () => {
    setBusy(true);
    const { error } = await createClient().rpc("submit_to_explore", { pid: projectId, press: cleanLinks(press), videos: cleanLinks(videos) });
    setBusy(false);
    if (error) return void toast.error(error.message);
    toast.success(editing ? "Saved. Reviewers see your changes." : "Sent to Nia for review.");
    onSent();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100svh-2rem)] flex-col gap-6 overflow-y-auto sm:max-w-130">
        <DialogTitle className="text-subtitle font-bold">{editing ? "Edit what Nia reviews" : "Send to Explore"}</DialogTitle>
        <DialogDescription className="text-small text-muted-foreground">
          {editing
            ? "It stays in review. Changes to the project itself show on its Explore page as you make them."
            : "Explore shows the cover, details, cast and crew, final assets and references, credited to your team. Nia reviews it first."}
        </DialogDescription>
        <Links label="Press features" placeholder="https://… (an article or feature)" links={press} onChange={setPress} />
        <Links label="Videos" placeholder="https://youtube.com/… or https://vimeo.com/…" links={videos} onChange={setVideos} />
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          {/* As it would look on Explore, with the links typed so far, in a new tab. */}
          <Button variant="secondary" className="sm:flex-1" asChild>
            <a href={madeOnNiaPreviewHref(projectId, { press: cleanLinks(press), videos: cleanLinks(videos) })} target="_blank" rel="noopener">
              Preview
            </a>
          </Button>
          <Button type="button" disabled={busy} onClick={() => void send()} className="sm:flex-1">
            {editing ? "Save changes" : "Send for review"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Links({ label, placeholder, links, onChange }: { label: string; placeholder: string; links: LinkRow[]; onChange: (links: LinkRow[]) => void }) {
  const set = (i: number, patch: Partial<LinkRow>) => onChange(links.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-small font-bold text-muted-foreground">{label}</legend>
      {links.map((l, i) => (
        <div key={i} className="flex items-center gap-2">
          <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-[2fr_3fr]">
            <Input value={l.title} onChange={(e) => set(i, { title: e.target.value })} placeholder="Title" aria-label={`${label} ${i + 1}: title`} maxLength={200} />
            <Input value={l.url} onChange={(e) => set(i, { url: e.target.value })} placeholder={placeholder} aria-label={`${label} ${i + 1}: link`} inputMode="url" />
          </div>
          <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove ${label.toLowerCase()} ${i + 1}`} onClick={() => onChange(links.filter((_, j) => j !== i))}>
            <X />
          </Button>
        </div>
      ))}
      {links.length < 10 && (
        <Button type="button" variant="ghost" size="compact" className="w-fit" onClick={() => onChange([...links, { title: "", url: "" }])}>
          <Plus />
          Add a link
        </Button>
      )}
    </fieldset>
  );
}
