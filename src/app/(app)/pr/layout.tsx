import type { Metadata } from "next";

import { PrTabs } from "@/components/pr/pr-tabs";

export const metadata: Metadata = {
  title: "PR · Nia OS",
};

// NiaPR, Nia OS's second surface (plan, sections 1 and 2): Today, Media, Intelligence, Pipeline
// and Campaigns, on the same account, workspace and design system as production.
export default function PrLayout({ children }: LayoutProps<"/pr">) {
  return (
    <div className="flex flex-1 flex-col gap-8 px-4 pt-8 pb-15 md:px-page">
      <div className="flex flex-col gap-4">
        <h1 className="text-h2 font-semibold tracking-tight text-foreground">PR</h1>
        <PrTabs />
      </div>
      {children}
    </div>
  );
}
