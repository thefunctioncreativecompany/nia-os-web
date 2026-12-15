import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { Skeleton } from "@/components/ui/skeleton";
import { isNiaStaff, loadMadeOnNia } from "@/features/made-on-nia/data";
import { PREVIEW } from "@/features/made-on-nia/types";
import { MadeOnNiaView } from "@/features/made-on-nia/made-on-nia-view";

export const metadata: Metadata = {
  title: "Made on Nia · Explore · Nia OS",
  robots: { index: false, follow: false },
};

// A Made on Nia project (Ika, 2026-12-14): approved by Nia staff, shown to everyone signed in, in
// Explore's title format. Read live from the project, so changes to it show here. Its owner can
// open it any time as a preview (2026-12-15), with `?draft=` carrying links not yet saved.
export default function Page({ params, searchParams }: PageProps<"/explore/made-on-nia/[id]">) {
  return (
    <Suspense fallback={<ProjectSkeleton />}>
      <Project params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Project({ params, searchParams }: Pick<PageProps<"/explore/made-on-nia/[id]">, "params" | "searchParams">) {
  // Supabase reads the clock, so this runs per request (CLAUDE.md working notes).
  await connection();
  const { id } = await params;
  const { draft } = await searchParams;
  const [project, reviewer] = await Promise.all([loadMadeOnNia(id, typeof draft === "string" ? draft.slice(0, 20000) : undefined, PREVIEW), isNiaStaff()]);
  if (!project) notFound();
  return <MadeOnNiaView project={project} reviewer={reviewer} />;
}

// Shaped like the page, as Explore's titles.
function ProjectSkeleton() {
  return (
    <div className="flex flex-1 flex-col gap-12 px-4 pt-10 md:px-page" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-5 w-36" />
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] xl:gap-16">
        <div className="flex flex-col gap-6">
          <Skeleton className="aspect-[19/10] w-full rounded-3xl" />
          <Skeleton className="h-9 w-2/3" />
          <Skeleton className="h-16 w-full" />
        </div>
        <Skeleton className="h-56 rounded-2xl" />
      </div>
    </div>
  );
}
