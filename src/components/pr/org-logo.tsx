import Image from "next/image";

import { cn } from "@/lib/utils";
import { initials } from "@/lib/initials";

// An organization's picture (Ika, 2026-12-02): its logo in a circle, like a profile picture, or
// its initials when its website has none. Each logo carries its own background (white, or dark
// for a white logo), and is a small file of Nia's own (public/pr-logos), so it loads as it is.
export function OrgLogo({ name, logo, className }: { name: string; logo: string | null; className?: string }) {
  return (
    <span className={cn("relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border", logo ? "bg-white" : "bg-secondary", className)}>
      {logo ? (
        <Image src={logo} alt="" fill sizes="96px" unoptimized className="object-cover" />
      ) : (
        <span aria-hidden className="text-micro font-semibold tracking-tight text-muted-foreground">
          {initials(name)}
        </span>
      )}
    </span>
  );
}
