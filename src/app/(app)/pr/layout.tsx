import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PR · Nia OS",
};

// NiaPR, Nia OS's second surface (plan, sections 1 and 2), laid out like Explore (Ika,
// 2026-12-02): the title, then each list's search, the categories (PrCategories) and its filters.
export default function PrLayout({ children }: LayoutProps<"/pr">) {
  return (
    <div className="flex w-full flex-1 flex-col px-4 pt-10 pb-24 md:px-page lg:pt-12.5">
      <h1 className="text-h2 font-semibold tracking-tight text-foreground">PR</h1>
      <div className="mt-6 flex flex-col">{children}</div>
    </div>
  );
}
