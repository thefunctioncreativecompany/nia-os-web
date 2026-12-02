import { Fragment } from "react";

// Text from the directory (an event's contacts, a lead's publicist, notes) with its web addresses
// and emails made into links (Ika, 2026-12-02: "links should be clickable").

const PATTERN = /(https?:\/\/[^\s<>"')\]]+|www\.[^\s<>"')\]]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)/g;
const linkClass = "text-foreground underline underline-offset-2 hover:text-nia-blue";

export function LinkedText({ text }: { text: string }) {
  const parts = text.split(PATTERN);
  return (
    <>
      {parts.map((part, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
        // A sentence's full stop or comma isn't part of the address.
        const tail = part.match(/[.,;:!?]+$/)?.[0] ?? "";
        const value = tail ? part.slice(0, -tail.length) : part;
        const email = !/^(https?:\/\/|www\.)/.test(value);
        const href = email ? `mailto:${value}` : value.startsWith("www.") ? `https://${value}` : value;
        return (
          <Fragment key={i}>
            <a href={href} target={email ? undefined : "_blank"} rel="noreferrer" onClick={(e) => e.stopPropagation()} className={linkClass}>
              {email ? value : value.replace(/^https?:\/\//, "").replace(/\/$/, "")}
            </a>
            {tail}
          </Fragment>
        );
      })}
    </>
  );
}
