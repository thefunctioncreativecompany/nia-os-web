"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// NiaPR's five tabs (plan, section 2), in the Projects tabs' look: the name over a 3px underline,
// Nia Blue on the open one. Today, Pipeline and Campaigns come in later steps: greyed out until then.
const TABS = [
  { label: "Today", href: null, opens: "with follow-ups (step P2)" },
  { label: "Media", href: "/pr/media" },
  { label: "Intelligence", href: "/pr/intelligence" },
  { label: "Pipeline", href: null, opens: "in step P3" },
  { label: "Campaigns", href: null, opens: "in step P4" },
] as const;

export function PrTabs() {
  const path = usePathname();
  return (
    <nav aria-label="PR" className="-mx-4 flex h-12 items-end gap-8 overflow-x-auto border-b border-border px-4 whitespace-nowrap md:mx-0 md:px-0">
      {TABS.map((tab) => {
        if (!tab.href) {
          return (
            <Tooltip key={tab.label}>
              <TooltipTrigger asChild>
                <span
                  role="link"
                  aria-disabled="true"
                  tabIndex={0}
                  aria-label={`${tab.label} (opens ${tab.opens})`}
                  className="flex h-full cursor-not-allowed flex-col justify-end gap-3 text-sm leading-[1.4] font-medium text-muted-foreground opacity-60"
                >
                  {tab.label}
                  <span aria-hidden className="h-0.75 w-full" />
                </span>
              </TooltipTrigger>
              <TooltipContent>Opens {tab.opens}</TooltipContent>
            </Tooltip>
          );
        }
        const active = path.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-full flex-col justify-end gap-3 text-sm leading-[1.4] outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              active ? "font-bold text-foreground" : "font-medium text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
            <span aria-hidden className={cn("h-0.75 w-full rounded-full", active ? "bg-nia-blue" : "bg-transparent")} />
          </Link>
        );
      })}
    </nav>
  );
}
