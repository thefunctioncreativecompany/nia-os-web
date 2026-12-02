"use client";

import { ShareButton, type ShareAction } from "@/components/arc/share-button/share-button";
import type { ProjectFile } from "@/lib/projects-data";
import { copyLinkAction, emailAction, fileFrom, niaUrl, sendAction, useCanSend } from "@/lib/share";

// Share for an uploaded project file (Ika, 2026-11-29). Its own link is private and expires within
// the hour, so the link shared is the project tab it sits on (open to people on the project), and
// Send hands the file itself to the device's share sheet where the device can.
export function FileShareButton({
  file,
  tab,
  side,
  variant = "ghost",
  className,
}: {
  file: ProjectFile;
  /** The project tab the file is shown on. */
  tab: "overview" | "documents" | "references";
  side?: "top" | "bottom";
  variant?: "ghost" | "outline" | "secondary";
  className?: string;
}) {
  const canSendFile = useCanSend(true);
  // Paths start with the project's id (project-files.tsx, uploadProjectFile).
  const projectId = file.path.split("/")[0];
  const page = () => niaUrl(`/projects/${projectId}${tab === "overview" ? "" : `?tab=${tab}`}`);
  const url = file.url;
  const actions: ShareAction[] = [
    copyLinkAction(page),
    emailAction(file.name, page),
    ...(url && canSendFile ? [sendAction(file.name, { file: () => fileFrom(url, file.name, file.mime) })] : []),
  ];
  return <ShareButton size="sm" variant={variant} side={side} actions={actions} className={className} />;
}
