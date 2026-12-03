"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus } from "lucide-react";
import { toast } from "sonner";

import { checkCoverFile, shrinkImage } from "@/lib/images";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

// Add poster on an event without one (Ika, 2026-12-02): a member picks the flyer they were sent; it
// goes to the private "pr-posters" bucket in two sizes, like the ones the directory came with, and the
// event points at it, credited to them (20261203010000_pr_event_poster_uploads.sql). The page then
// reloads its data, so the poster shows here and in the gallery.

/** The card size's width: Explore-sized for a tall poster, wider for a landscape one. */
const CARD_W = { tall: 780, wide: 1200 };
const FULL_W = 1920;

export function AddPosterButton({ eventId, eventName }: { eventId: string; eventName: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  const add = async (file: File) => {
    const problem = checkCoverFile(file);
    if (problem) return void toast.error(problem);
    setBusy(true);
    try {
      const bitmap = await createImageBitmap(file);
      const { width, height } = bitmap;
      bitmap.close();
      const cardW = Math.min(width, height >= width ? CARD_W.tall : CARD_W.wide);
      const [card, full] = await Promise.all([shrinkImage(file, cardW), shrinkImage(file, FULL_W)]);
      const supabase = createClient();
      const bucket = supabase.storage.from("pr-posters");
      for (const [size, body] of [["card", card], ["full", full]] as const) {
        const { error } = await bucket.upload(`${eventId}/${size}.jpg`, body, { contentType: "image/jpeg", upsert: true, cacheControl: "86400" });
        if (error) throw error;
      }
      const { error } = await supabase.rpc("pr_add_event_poster", { event: eventId, width: cardW, height: Math.round((height * cardW) / width) });
      if (error) throw error;
      toast.success("Poster added");
      router.refresh();
    } catch {
      toast.error("Couldn't add the poster. Try again.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => e.target.files?.[0] && add(e.target.files[0])} />
      <Button variant="secondary" disabled={busy} onClick={() => input.current?.click()} aria-label={`Add a poster for ${eventName}`} className="self-start">
        <ImagePlus aria-hidden data-icon="inline-start" /> {busy ? "Adding…" : "Add poster"}
      </Button>
    </>
  );
}
