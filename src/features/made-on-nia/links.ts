import type { Video } from "@/lib/explore";

// The video links a team adds when sending a project to Explore: YouTube and Vimeo play on the
// page, as a title's trailers do; any other address shows as a link out.

const YOUTUBE_ID = /^[\w-]{11}$/;

/** A YouTube or Vimeo address as a video Explore can play, or null. */
export function videoFromUrl(url: string): Video | null {
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www\.|m\.)/, "");
  let id: string | null = null;
  let provider: Video["provider"] = "youtube";
  if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id = u.searchParams.get("v") ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1] ?? null;
  } else if (host === "vimeo.com" || host === "player.vimeo.com") {
    provider = "vimeo";
    id = u.pathname.match(/\/(\d{6,12})(?:\/|$)/)?.[1] ?? null;
  }
  if (!id || (provider === "youtube" && !YOUTUBE_ID.test(id))) return null;
  return { provider, video_id: id, kind: "clip", label: null, channel: null, is_official: true, is_primary: false, season_id: null };
}

/** Links typed into the send-to-Explore form: http(s) addresses only, at most ten, no repeats. */
export function cleanLinks(links: { title: string; url: string }[]) {
  const seen = new Set<string>();
  return links
    .map((l) => ({ title: l.title.trim().slice(0, 200), url: l.url.trim() }))
    .filter((l) => {
      if (!/^https?:\/\/\S{3,490}$/.test(l.url) || seen.has(l.url)) return false;
      seen.add(l.url);
      return true;
    })
    .slice(0, 10);
}
