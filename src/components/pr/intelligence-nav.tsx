"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { chipClass } from "@/components/nia/filter-bar";
import { NotYet } from "@/components/nia/not-yet";

// Intelligence's three views (plan, section 2): events, story leads, and brand signals (step P3).
export function IntelligenceNav() {
  const path = usePathname();
  const links = [
    { href: "/pr/intelligence/events", label: "Events" },
    { href: "/pr/intelligence/leads", label: "Story leads" },
  ];
  return (
    <div className="flex flex-wrap items-center gap-3">
      <nav aria-label="Intelligence" className="flex items-center gap-2">
        {links.map((l) => (
          <Link key={l.href} href={l.href} aria-current={path.startsWith(l.href) ? "page" : undefined} className={chipClass(path.startsWith(l.href))}>
            {l.label}
          </Link>
        ))}
        <span aria-disabled="true" className={`${chipClass(false)} cursor-not-allowed opacity-60`}>
          Brand signals
        </span>
      </nav>
      <NotYet>Brand signals and the year-ahead view open in step P3.</NotYet>
    </div>
  );
}
