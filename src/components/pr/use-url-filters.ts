"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";

// The PR lists keep their filters in the address (so a filtered list can be shared and Back works):
// the page reads them on the server and fetches one page; this changes them. Typing in the search
// waits a moment before asking for the new page. Changing a filter goes back to page 1.
export function useUrlFilters(current: Record<string, string | undefined>) {
  const router = useRouter();
  const path = usePathname();
  const [pending, startTransition] = useTransition();

  function set(changes: Record<string, string | null | undefined>, { keepPage = false } = {}) {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...current, ...changes })) if (v) next.set(k, v);
    if (!keepPage && !("page" in changes)) next.delete("page");
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${path}?${qs}` : path, { scroll: false }));
  }

  return { set, pending };
}

/** A search box's text, sent to the address shortly after typing stops. */
export function useDebouncedSearch(initial: string, onSettle: (q: string) => void) {
  const [value, setValue] = useState(initial);
  const settle = useRef(onSettle);
  useEffect(() => {
    settle.current = onSettle;
  });
  useEffect(() => {
    if (value === initial) return;
    const t = window.setTimeout(() => settle.current(value), 300);
    return () => window.clearTimeout(t);
  }, [value, initial]);
  return [value, setValue] as const;
}
