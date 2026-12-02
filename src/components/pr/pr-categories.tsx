"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";
import { ChipRow, chipClass } from "@/components/nia/filter-bar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

// PR's categories, under the search as on Explore (Ika, 2026-12-02): Contacts, Events and Press
// kits as chips, Story leads and Brand signals under More. Brand signals opens in step P3. Today,
// Pipeline and Campaigns join when they're built, rather than sitting greyed out.

const MAIN = [
  { href: "/pr/contacts", label: "Contacts" },
  { href: "/pr/events", label: "Events" },
  { href: "/pr/press-kits", label: "Press kits" },
];
const MORE = [{ href: "/pr/leads", label: "Story leads" }];

export function PrCategories() {
  const path = usePathname();
  const on = (href: string) => path === href || path.startsWith(`${href}/`);
  const inMore = MORE.find((m) => on(m.href));
  return (
    <ChipRow role="navigation" aria-label="PR categories">
      {MAIN.map((c) => (
        <Link key={c.href} href={c.href} aria-current={on(c.href) ? "page" : undefined} className={chipClass(on(c.href))}>
          {c.label}
        </Link>
      ))}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-current={inMore ? "page" : undefined} className={chipClass(Boolean(inMore))}>
            {inMore?.label ?? "More"}
            <ChevronDown aria-hidden className="size-3.5" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-52 rounded-2xl p-2">
          {MORE.map((m) => (
            <DropdownMenuItem key={m.href} asChild className={cn("h-10 rounded-lg text-sm", on(m.href) && "bg-accent font-semibold")}>
              <Link href={m.href}>{m.label}</Link>
            </DropdownMenuItem>
          ))}
          <DropdownMenuItem disabled className="flex h-auto flex-col items-start gap-0 rounded-lg py-2 text-sm">
            Brand signals
            <span className="text-caption text-muted-foreground">Opens in step P3</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </ChipRow>
  );
}

/** The top of every PR list: the search, the categories, then that list's own filters. */
export function PrListHeader({ search, filters }: { search: React.ReactNode; filters?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4.5">
      {search}
      <PrCategories />
      {filters}
    </div>
  );
}
