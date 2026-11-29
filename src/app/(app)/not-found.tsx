import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { PlainScreen, plainActionClass } from "@/components/nia/plain-screen";

export const metadata: Metadata = { title: "Not found · Nia OS" };

// Inside the app, so the navbar stays: a wrong link, or a project or document that was deleted
// or isn't shared with you.
export default function NotFound() {
  return (
    <PlainScreen
      message="This page couldn’t be found."
      action={
        <Button asChild variant="link" size="sm" className={plainActionClass}>
          <Link href="/home">Go to Home</Link>
        </Button>
      }
    />
  );
}
