import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { BackLink } from "@/components/nia/back-link";
import { ExploreCard } from "@/components/explore/title-card";
import { listMadeOnNia } from "@/features/made-on-nia/data";
import { MADE_ON_NIA, niaItem } from "@/features/made-on-nia/types";

export const metadata: Metadata = {
  title: "Made on Nia · Explore · Nia OS",
};

// View all for Made on Nia: every approved project, newest first.
export default function Page() {
  return (
    <div className="flex w-full flex-col px-4 pt-10 pb-24 md:px-page lg:pt-12.5">
      <BackLink href="/explore" className="w-fit rounded-sm text-sm leading-[1.4] font-bold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
        ← Back to Explore
      </BackLink>
      <h1 className="mt-8 text-h2 font-semibold tracking-tight text-foreground">{MADE_ON_NIA}</h1>
      <Suspense fallback={null}>
        <All />
      </Suspense>
    </div>
  );
}

async function All() {
  await connection();
  const cards = await listMadeOnNia();
  if (!cards.length) return <p className="mt-8 text-lead text-muted-foreground">Nothing here yet.</p>;
  return (
    <ul className="mt-8 grid grid-cols-1 items-start gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map((c) => {
        const item = niaItem(c);
        return (
          <li key={c.id}>
            <ExploreCard item={item} href={item.href()} sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw" />
          </li>
        );
      })}
    </ul>
  );
}
