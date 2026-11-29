import type { Metadata } from "next";
import { geist, geistMono, instrumentSerif } from "@/lib/fonts";
import { Toaster } from "@/components/ui/sonner";
import { Analytics } from "@/components/analytics";
import { THEME_SCRIPT } from "@/lib/theme";
import { PHONE_NOTICE_SCRIPT } from "@/lib/phone-notice";
import "./globals.css";

// The live site, so link-preview images get full addresses (same as Supabase's Site URL).
export const metadata: Metadata = {
  metadataBase: new URL("https://app.niatechnologies.co"),
  title: "Nia OS",
  description: "The operating system for creative production.",
  // The share picture is opengraph-image.jpg next to this file (X uses it too).
  openGraph: {
    title: "Nia OS",
    description: "The operating system for creative production.",
    siteName: "Nia OS",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geist.variable} ${instrumentSerif.variable} ${geistMono.variable} h-full antialiased`}
      // The theme script adds "dark" before React loads, so the class differs from the server's.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT + PHONE_NOTICE_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster />
        <Analytics />
      </body>
    </html>
  );
}
