"use client";

import { useRef, useState } from "react";
import { Link2, Mail, Send } from "lucide-react";
import { toast } from "sonner";

import { ShareButton, type ShareAction } from "@/components/arc/share-button/share-button";
import { createClient } from "@/lib/supabase/client";
import { niaUrl, useCanSend } from "@/lib/share";

// One share for a project's final assets (Ika, 2026-12-14: "remove sharing individual image,
// replace with a share icon on the right side of the gallery"): it shares the gallery link
// (/gallery/[token], final assets only). Owners only, as only they can turn that link on. The
// link is looked up when the icon is first pointed at or focused; if it's off, choosing an action
// turns it on (Share > Final assets gallery turns it off again).
export function GalleryShareButton({ projectId, title }: { projectId: string; title: string }) {
  const canSendLink = useCanSend();
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const looking = useRef<Promise<string | null> | null>(null);

  const lookUp = () => {
    looking.current ??= Promise.resolve(createClient().rpc("project_gallery_link", { pid: projectId })).then(({ data, error }) => {
      const found = error ? null : ((data as string | null) ?? null);
      setToken(found);
      return found;
    });
    return looking.current;
  };
  // The link, turning it on when it's off.
  const ensure = async () => {
    const known = token ?? (await lookUp());
    if (known) return known;
    const { data, error } = await createClient().rpc("set_gallery_link", { pid: projectId, enabled: true });
    if (error || !data) {
      toast.error(`Couldn't turn on the gallery link${error ? `: ${error.message}` : ""}`);
      throw error ?? new Error("No link");
    }
    setToken(data as string);
    looking.current = Promise.resolve(data as string);
    toast.success("Gallery link on. Turn it off in Share.");
    return data as string;
  };
  const link = async () => niaUrl(`/gallery/${await ensure()}`);
  const subject = `${title || "Final assets"}: final assets`;

  const actions: ShareAction[] = [
    {
      id: "copy",
      label: "Copy link",
      doneLabel: "Copied",
      icon: <Link2 />,
      // The clipboard takes the link as a promise, so it still counts as the press when the link
      // has to be turned on first.
      run: () =>
        typeof ClipboardItem !== "undefined"
          ? navigator.clipboard.write([new ClipboardItem({ "text/plain": link().then((url) => new Blob([url], { type: "text/plain" })) })])
          : link().then((url) => navigator.clipboard.writeText(url)),
    },
    {
      id: "email",
      label: "Email",
      icon: <Mail />,
      run: async () => {
        window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(await link())}`;
      },
    },
    ...(canSendLink
      ? [
          {
            id: "send",
            label: "Send",
            doneLabel: "Sent",
            icon: <Send />,
            // Closing the share sheet rejects, so the fan stays open (like sendAction).
            run: async () => navigator.share({ title: subject, url: await link() }),
          },
        ]
      : []),
  ];

  return (
    <span className="contents" onPointerOver={() => void lookUp()} onFocus={() => void lookUp()}>
      <ShareButton size="icon" label="" ariaLabel="Share final assets" variant="ghost" side="bottom" actions={actions} />
    </span>
  );
}
