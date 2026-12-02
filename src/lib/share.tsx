"use client";

import { useSyncExternalStore } from "react";
import { Link2, Mail, Send } from "lucide-react";
import type { ShareAction } from "@/components/arc/share-button/share-button";

// The actions the Share button offers, built the same way everywhere (Ika, 2026-11-29). Nothing
// here sends on its own: copying puts a link on the clipboard, email opens the person's own mail
// app, and Send opens the device's share sheet (phones, Safari, Chrome on Windows and macOS).

/** An address in Nia, from a path. */
export const niaUrl = (path: string) => `${window.location.origin}${path}`;

export const copyLinkAction = (url: () => string): ShareAction => ({
  id: "copy",
  label: "Copy link",
  doneLabel: "Copied",
  icon: <Link2 />,
  run: () => navigator.clipboard.writeText(url()),
});

export const emailAction = (subject: string, url: () => string): ShareAction => ({
  id: "email",
  label: "Email",
  icon: <Mail />,
  run: () => {
    window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(url())}`;
  },
});

/** Whether this device can share a link, or a file when `file` is true, through its share sheet. */
export function canSend(file = false) {
  if (typeof navigator === "undefined" || typeof navigator.share !== "function") return false;
  if (!file) return true;
  try {
    return navigator.canShare?.({ files: [new File([""], "x.txt", { type: "text/plain" })] }) ?? false;
  } catch {
    return false;
  }
}

/**
 * The device's share sheet, with a link or a file made when it's chosen. Cancelling the sheet
 * rejects, so the fan stays open.
 */
export const sendAction = (title: string, what: { url?: () => string; file?: () => Promise<File> }, label = "Send"): ShareAction => ({
  id: "send",
  label,
  doneLabel: "Sent",
  icon: <Send />,
  run: async () => {
    const file = what.file ? await what.file() : undefined;
    await navigator.share({ title, ...(file ? { files: [file] } : {}), ...(what.url ? { url: what.url() } : {}) });
  },
});

/** A private project file, fetched through its signed link and handed over as a file. */
export async function fileFrom(url: string, name: string, type?: string): Promise<File> {
  const blob = await (await fetch(url)).blob();
  return new File([blob], name, { type: type || blob.type });
}

/** `canSend`, checked after the page is up, so the server and the browser draw the same thing. */
export function useCanSend(file = false) {
  return useSyncExternalStore(
    noChange,
    () => canSend(file),
    () => false,
  );
}
const noChange = () => () => {};
