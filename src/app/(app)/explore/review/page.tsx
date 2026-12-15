import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { isNiaStaff, reviewQueue } from "@/features/made-on-nia/data";
import { ReviewList } from "@/features/made-on-nia/review-list";

export const metadata: Metadata = {
  title: "Review · Made on Nia · Nia OS",
  robots: { index: false, follow: false },
};

// Nia staff review projects sent to Explore (Ika, 2026-12-14: "my approval first"). Everyone else
// gets "not found"; the database checks again on every decision.
export default function Page() {
  return (
    <div className="flex w-full flex-col px-4 pt-10 pb-24 md:px-page lg:pt-12.5">
      <Suspense fallback={null}>
        <Review />
      </Suspense>
    </div>
  );
}

async function Review() {
  await connection();
  if (!(await isNiaStaff())) notFound();
  return <ReviewList items={await reviewQueue()} />;
}
