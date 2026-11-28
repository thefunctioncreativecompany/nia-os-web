import type { Metadata } from "next";

import { GenresAll } from "@/components/explore/genres-all";
import { genreRows } from "@/features/explore/search-data";

export const metadata: Metadata = {
  title: "Genres · Explore · Nia OS",
};

// View all for Browse by's Genre switch (Ika, 2026-11-28): every genre on Explore. Known ahead of
// time, so it's drawn once at build, like Studios.
export default function Page() {
  return <GenresAll rows={genreRows()} />;
}
