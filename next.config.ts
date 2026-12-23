import type { NextConfig } from "next";

const SUPABASE_HOST = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname : null;

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  images: {
    // Vercel's own resizer again, now that Nia is on Vercel Pro (Ika, 2026-11-27). Nia's own
    // resizer (/api/img, 2026-11-09 to 2026-11-27) ran on Nia's server and used up the Hobby
    // plan's 4 hours of CPU a month, which paused the site.
    // 90 for the full-bleed auth/onboarding hero images; 75 is the default elsewhere.
    qualities: [75, 90],
    // AVIF first (Explore's posters are the heaviest part of any page; speed audit 2026-10-31),
    // WebP for browsers without it.
    formats: ["image/avif", "image/webp"],
    // Project covers and profile photos in Supabase Storage.
    // YouTube's own trailer thumbnails (Explore), fetched by our server so the browser doesn't
    // contact YouTube until Play is pressed.
    remotePatterns: [
      // Nia's own Supabase project only, so other projects' pictures can't use Nia's allowance.
      ...(SUPABASE_HOST ? [{ protocol: "https" as const, hostname: SUPABASE_HOST, pathname: "/storage/v1/object/public/**" }] : []),
      // Private project files through their signed links (final assets grids and the gallery
      // link, 2026-12-14): tiles arrive at their size as AVIF/WebP instead of 600-800 KB JPEGs,
      // and Vercel keeps the resized copy, so Supabase sends each picture once. The links stay
      // the same for 45 minutes (src/lib/file-links.ts), which is what lets the copy be reused.
      ...(SUPABASE_HOST ? [{ protocol: "https" as const, hostname: SUPABASE_HOST, pathname: "/storage/v1/object/sign/**" }] : []),
      { protocol: "https", hostname: "i.ytimg.com", pathname: "/vi/**" },
      // Film people's free photos on Wikimedia Commons (Explore's Cast & Crew), loaded unoptimized.
      { protocol: "https", hostname: "upload.wikimedia.org", pathname: "/wikipedia/commons/**" },
      // Film people's TMDB profile photos where Commons has none (2026-12-23), loaded unoptimized.
      { protocol: "https", hostname: "image.tmdb.org", pathname: "/t/p/**" },
      // Google account photos (people who signed up with Google).
      { protocol: "https", hostname: "lh3.googleusercontent.com", pathname: "/a/**" },
      { protocol: "https", hostname: "lh3.googleusercontent.com", pathname: "/a-/**" },
    ],
  },
  partialPrefetching: true,
  // Security headers on every page (security review, 2026-10-28): no other site may show Nia
  // inside a frame (stops clickjacking on sign-in, Share and Delete), browsers mustn't guess
  // file types, other sites see only our address (not the page or its share token) when someone
  // follows a link out, and camera, microphone and location stay off (nothing uses them).
  // HTTPS-only (HSTS) is already sent by Vercel.
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ],
      },
      // The offline helper (public/sw.js) is always fetched fresh, so a fix reaches everyone.
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
    ];
  },
  // Home moved from /dashboard; keep old links and bookmarks working.
  async redirects() {
    return [
      { source: "/dashboard", destination: "/home", permanent: true },
      // "Preview Explore" before early access opened Explore itself (Ika, 2026-10-21).
      { source: "/explore/preview", destination: "/explore", permanent: false },
      // By category now lives on Explore itself (Ika, 2026-10-29).
      { source: "/explore/categories", destination: "/explore#by-category", permanent: false },
      // Parked and removed (2026-11-02 audit; git tag parked-2026-11-02): old links land nearby.
      { source: "/marketplace/:path*", destination: "/home", permanent: false },
      { source: "/explore/feed", destination: "/explore", permanent: false },
      { source: "/explore/all/quick", destination: "/explore/all", permanent: false },
      // PR's lists moved under one row of categories (Ika, 2026-12-02).
      { source: "/pr/media", destination: "/pr/contacts", permanent: false },
      { source: "/pr/intelligence", destination: "/pr/events", permanent: false },
      { source: "/pr/intelligence/events", destination: "/pr/events", permanent: false },
      { source: "/pr/intelligence/leads", destination: "/pr/leads", permanent: false },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        // CSS modules (the uiarc components) don't use Tailwind, and renaming them to
        // plain .css would drop their scoped class names.
        condition: { not: { path: /\.module\.css$/ } },
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
