import type { Metadata } from "next";

import { AiGuide } from "@/features/help/ai-guide-view";

export const metadata: Metadata = {
  title: "Get started with AI · Nia OS",
};

export default function Page() {
  return <AiGuide />;
}
