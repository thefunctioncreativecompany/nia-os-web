import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Wordmark } from "@/components/nia/wordmark";
import { galleryHead, loadGallery } from "@/features/gallery/data";
import { GalleryView } from "@/features/gallery/gallery-view";

// A project's final assets behind its gallery link (Ika, 2026-12-14): the pictures, videos and
// files tagged Final, to view or download one by one or all together. Nothing else about the
// project. Works without signing in, stops working when the owner turns the link off, and stays
// out of search engines.
export async function generateMetadata({ params }: PageProps<"/gallery/[token]">): Promise<Metadata> {
  // Supabase reads the clock, so this runs per request (CLAUDE.md working notes).
  await connection();
  const { token } = await params;
  const head = await galleryHead(token);
  if (!head) return { title: "Link off · Nia OS", robots: { index: false, follow: false } };
  const title = head.title || "Final assets";
  const description = head.owner_name ? `Final assets shared by ${head.owner_name}` : "Final assets";
  // The project's cover as the link's picture (Ika, 2026-12-14), like its share link; the NIA card
  // when it has none.
  const images = [head.cover_url ? { url: head.cover_url, width: 1600, height: 842, alt: title } : { url: "/brand/share-preview.png", width: 1200, height: 630, alt: "Nia OS" }];
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { title, description, siteName: "Nia OS", type: "website", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export default function Page({ params }: PageProps<"/gallery/[token]">) {
  return (
    <div className="flex min-h-svh flex-col bg-background">
      <header className="flex items-center border-b border-border px-4 py-4 md:px-page">
        <Link href="/" className="inline-flex rounded-sm">
          <Wordmark />
        </Link>
      </header>
      <main className="flex w-full flex-1 flex-col px-4 py-10 md:px-page md:py-15">
        <Suspense fallback={<GallerySkeleton />}>
          <SharedGallery params={params} />
        </Suspense>
      </main>
      <footer className="bg-nia-footer px-4 py-5 text-center text-small text-white/50">Shared from Nia OS, the operating system for creative production.</footer>
    </div>
  );
}

async function SharedGallery({ params }: Pick<PageProps<"/gallery/[token]">, "params">) {
  await connection();
  const { token } = await params;
  const gallery = await loadGallery(token);
  if (!gallery) return <LinkOff />;
  return <GalleryView gallery={gallery} />;
}

function LinkOff() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 py-15 text-center">
      <h1 className="text-h2 font-semibold tracking-tight text-foreground">This link is off</h1>
      <p className="max-w-110 text-lead text-muted-foreground">The owner has turned off this gallery link, or the link has changed. Ask them for a new one.</p>
      <Button asChild variant="outline">
        <Link href="/">Go to Nia</Link>
      </Button>
    </div>
  );
}

function GallerySkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-10 w-1/2" />
      <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="aspect-[3/4] w-full rounded-sm" />
        ))}
      </div>
    </div>
  );
}
