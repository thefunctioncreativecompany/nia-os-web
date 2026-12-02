import { IntelligenceNav } from "@/components/pr/intelligence-nav";

export default function IntelligenceLayout({ children }: LayoutProps<"/pr/intelligence">) {
  return (
    <div className="flex flex-col gap-6">
      <IntelligenceNav />
      {children}
    </div>
  );
}
