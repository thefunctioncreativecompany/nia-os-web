import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { Skeleton } from "@/components/ui/skeleton";
import { loadMadeOnNia } from "@/features/made-on-nia/data";
import { MadeOnNiaGallery } from "@/features/made-on-nia/made-on-nia-gallery";

export const metadata: Metadata = {
  title: "Final assets · Made on Nia · Nia OS",
  robots: { index: false, follow: false },
};

// Every final asset of a Made on Nia project (View all on its page). The same people see it as
// the page: the database decides.
export default function Page({ params }: PageProps<"/explore/made-on-nia/[id]/final-assets">) {
  return (
    <Suspense
      fallback={
        <div className="grid grid-cols-2 gap-1 px-4 pt-28 sm:grid-cols-4 md:px-page" aria-busy="true" aria-label="Loading">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="aspect-[3/4] rounded-sm" />
          ))}
        </div>
      }
    >
      <Gallery params={params} />
    </Suspense>
  );
}

async function Gallery({ params }: Pick<PageProps<"/explore/made-on-nia/[id]/final-assets">, "params">) {
  // Supabase reads the clock, so this runs per request (CLAUDE.md working notes).
  await connection();
  const { id } = await params;
  const project = await loadMadeOnNia(id);
  if (!project) notFound();
  return <MadeOnNiaGallery project={project} part="final-assets" />;
}
