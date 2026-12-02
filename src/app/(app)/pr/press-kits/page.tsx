import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { listPressKits, pressOutlets, PRESS_KITS_PAGE } from "@/features/pr/press-kits";
import { PressKitsBrowser } from "@/components/pr/press-kits-browser";
import { PrListSkeleton } from "@/components/pr/list-skeleton";

export const metadata: Metadata = {
  title: "Press kits · PR · Nia OS",
};

export default function Page({ searchParams }: PageProps<"/pr/press-kits">) {
  return (
    <Suspense fallback={<PrListSkeleton label="Loading press kits" />}>
      <PressKits searchParams={searchParams} />
    </Suspense>
  );
}

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

async function PressKits({ searchParams }: Pick<PageProps<"/pr/press-kits">, "searchParams">) {
  await connection();
  const params = await searchParams;
  const q = one(params.q).slice(0, 120);
  const outlets = pressOutlets();
  const outlet = outlets.includes(one(params.outlet)) ? one(params.outlet) : null;
  const page = Math.max(1, Math.min(100, Number.parseInt(one(params.page), 10) || 1));
  const { rows, total } = listPressKits({ q, outlet, page });
  return <PressKitsBrowser q={q} outlet={outlet} outlets={outlets} page={page} pageSize={PRESS_KITS_PAGE} total={total} rows={rows} />;
}
