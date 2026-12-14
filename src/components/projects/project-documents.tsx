"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, Download, FilePlus2, FolderMinus } from "lucide-react";
import { toast } from "sonner";

import type { ProjectDocument, ProjectFile } from "@/lib/projects-data";
import { isUploadedDocument, timeAgo } from "@/lib/projects";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { FlatIcon } from "@/features/templates/components/flat-icon";
import { PageIcon, useProjectFiles } from "@/components/projects/project-files";
import { FileShareButton } from "./file-share-button";
import { DeleteButton } from "@/components/arc/delete-button/delete-button";
import { ShareButton } from "@/components/arc/share-button/share-button";
import { copyLinkAction, emailAction, niaUrl } from "@/lib/share";

// The dialog and the template suggestions behind it load the first time it opens.
const AddDocumentDialog = dynamic(() => import("./add-document-dialog").then((m) => m.AddDocumentDialog), { ssr: false });

const STATUS: Record<string, string> = { draft: "Draft", ready: "Ready to export", paid: "Paid" };

/** Free plan (Ika, 2026-10-19): up to 5 documents a project, one of each template. Teams lifts both. */
export const FREE_DOCUMENT_LIMIT = 5;

// Documents saved to this project (build step 8): open one to keep working on it, remove it from
// the project (it stays in its maker's drafts), or add a new one from a template, which is saved
// here as soon as it's started. Documents uploaded to the project are listed here too, newest
// first with the rest (Ika, 2026-11-21, UB1: they were only in Files, so hard to find); they stay
// in Files as well and don't count toward the free plan's documents.
export function ProjectDocuments({ projectId, documents, uploads, icons, canEdit, isOwner, userId, now }: { projectId: string; documents: ProjectDocument[]; uploads: ProjectFile[]; icons: Record<string, string>; canEdit: boolean; isOwner: boolean; userId: string; now: number }) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [removed, setRemoved] = useState<string[]>([]);
  const list = documents.filter((d) => !removed.includes(d.id));
  const files = useProjectFiles(uploads);
  const entries = [
    ...list.map((doc) => ({ at: doc.updatedAt, doc, file: null })),
    ...files.live.filter(isUploadedDocument).map((file) => ({ at: file.createdAt, doc: null, file })),
  ].toSorted((a, b) => b.at.localeCompare(a.at));

  const remove = async (doc: ProjectDocument) => {
    setRemoved((r) => [...r, doc.id]);
    const { error } = await createClient().from("documents").update({ project_id: null }).eq("id", doc.id);
    if (error) {
      setRemoved((r) => r.filter((id) => id !== doc.id));
      return void toast.error(`Couldn't remove ${doc.title}: ${error.message}`);
    }
    toast.success(`Removed ${doc.title} from this project`);
    router.refresh();
  };

  // Deleting: the person who made it, or the project owner (audit #3).
  const destroy = async (doc: ProjectDocument) => {
    const { error } = await createClient().rpc("soft_delete_document", { doc_id: doc.id });
    if (error) {
      toast.error(`Couldn't delete ${doc.title}: ${error.message}`);
      throw error;
    }
  };
  // After the delete button has shown Deleted, the row goes.
  const destroyed = (doc: ProjectDocument) => {
    setRemoved((r) => [...r, doc.id]);
    router.refresh();
  };

  return (
    <section aria-labelledby="documents" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="documents" className="flex items-baseline gap-2 text-lg leading-[1.4] font-bold text-foreground">
          Documents
          <span className="text-small font-semibold whitespace-nowrap text-muted-foreground">
            {list.length} of {FREE_DOCUMENT_LIMIT} templates
          </span>
        </h2>
        {canEdit && (
          <Button variant="outline" size="compact" onClick={() => setAdding(true)}>
            <FilePlus2 aria-hidden /> Add document
          </Button>
        )}
      </div>
      {entries.length === 0 ? (
        <p className="text-small text-muted-foreground">
          {canEdit ? "No documents yet. Upload your own, or start a call sheet, shotlist and more from a template." : "No documents yet."}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {entries.map(({ doc, file }) =>
            file ? (
              <li key={file.id} className="hover-sweep group flex items-center gap-3 rounded-xl border border-border bg-card p-3 has-[[aria-expanded=true]]:z-40">
                <span className="flex size-10 shrink-0 items-center justify-center">
                  <PageIcon name={file.name} kind={file.kind} />
                </span>
                {file.url ? (
                  <a href={file.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                    <span className="block truncate text-sm font-bold text-foreground group-hover:underline">{file.name}</span>
                    <span className="block truncate text-caption text-muted-foreground">Uploaded · {timeAgo(file.createdAt, now)}</span>
                  </a>
                ) : (
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-foreground">{file.name}</span>
                    <span className="block truncate text-caption text-muted-foreground">Uploaded · {timeAgo(file.createdAt, now)}</span>
                  </span>
                )}
                <FileShareButton file={file} tab="documents" />
                {file.url && (
                  <Button asChild variant="ghost" size="icon-sm" aria-label={`Download ${file.name}`}>
                    <a href={`${file.url}&download=${encodeURIComponent(file.name)}`}>
                      <Download />
                    </a>
                  </Button>
                )}
                {canEdit && (
                  <Button variant="ghost" size="icon-sm" aria-label={`Archive ${file.name}`} onClick={() => void files.remove(file)}>
                    <Archive />
                  </Button>
                )}
              </li>
            ) : (
              doc && (
            <li key={doc.id} className="hover-sweep group flex flex-col gap-2 rounded-xl border border-border bg-card p-3 has-[[aria-expanded=true]]:z-40">
              <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-nia-panel">
                <FlatIcon name={icons[doc.templateCode] ?? "file"} size="sm" className="size-5" />
              </span>
              <Link href={`/templates/${doc.templateCode}?doc=${doc.id}`} className="min-w-0 flex-1 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                <span className="block truncate text-sm font-bold text-foreground group-hover:underline">{doc.title}</span>
                <span className="block truncate text-caption text-muted-foreground">
                  {STATUS[doc.status] ?? doc.status} · {timeAgo(doc.updatedAt, now)}
                </span>
              </Link>
              <ShareButton
                size="sm"
                variant="ghost"
                actions={[
                  copyLinkAction(() => niaUrl(`/templates/${doc.templateCode}?doc=${doc.id}`)),
                  emailAction(doc.title, () => niaUrl(`/templates/${doc.templateCode}?doc=${doc.id}`)),
                ]}
              />
              {canEdit && (
                <Button variant="ghost" size="icon-sm" aria-label={`Remove ${doc.title} from this project`} onClick={() => remove(doc)}>
                  <FolderMinus />
                </Button>
              )}
              {(isOwner || doc.createdBy === userId) && (
                <DeleteButton
                  label={`Delete ${doc.title}`}
                  question="For everyone on the project?"
                  onDelete={() => destroy(doc)}
                  onDeleted={() => destroyed(doc)}
                />
              )}
              </div>
            </li>
              )
            ),
          )}
        </ul>
      )}
      <AddDocumentDialog projectId={projectId} existing={list} open={adding} onOpenChange={setAdding} />
    </section>
  );
}
