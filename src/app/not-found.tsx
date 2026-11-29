import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { PlainScreen, plainActionClass } from "@/components/nia/plain-screen";

export const metadata: Metadata = { title: "Not found · Nia OS" };

// Everywhere else (an unknown address, a turned-off share link). The bare address takes
// signed-in people home and everyone else to Log in.
export default function NotFound() {
  return (
    <main className="flex min-h-svh flex-col bg-background">
      <PlainScreen
        message="This page couldn’t be found."
        action={
          <Button asChild variant="link" size="sm" className={plainActionClass}>
            <Link href="/">Go to Nia</Link>
          </Button>
        }
      />
    </main>
  );
}
