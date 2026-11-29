"use client";

import { geist } from "@/lib/fonts";
import { THEME_SCRIPT } from "@/lib/theme";
import { CrashScreen } from "@/components/nia/crash-screen";
import "./globals.css";

// Last resort, when the outer frame itself fails: it replaces the root layout, so it brings its
// own page, styles, font and theme.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en" className={`${geist.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <title>Something went wrong · Nia OS</title>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-svh flex-col bg-background">
        <CrashScreen error={error} retry={retry} />
      </body>
    </html>
  );
}
