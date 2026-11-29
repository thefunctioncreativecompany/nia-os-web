import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

// The plain full-page message (Ika, 2026-11-29: "as simple as this Vercel screen"): one centred
// line, one quiet way onwards, and for crashes a short reference at the bottom that matches the
// server log. Used for "not found", a page that crashed, and the phone notice.
export function PlainScreen({
  message,
  action,
  reference,
  className,
}: {
  message: ReactNode;
  action?: ReactNode;
  reference?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative flex flex-1 flex-col items-center justify-center gap-3 px-4 py-20 text-center",
        className,
      )}
    >
      <p className="max-w-md text-lead text-foreground">{message}</p>
      {action}
      {reference && (
        <p className="absolute inset-x-0 bottom-6 text-caption text-muted-foreground">Ref {reference}</p>
      )}
    </div>
  );
}

/** The quiet grey link under the message. */
export const plainActionClass = "font-normal text-small text-muted-foreground hover:text-foreground";
