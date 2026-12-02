// NiaPR: every outlet, publication, studio, platform, broadcaster and festival already on Explore,
// as public directory organizations (source "nia-explore", read by everyone signed in).
//
//   node scripts/build-pr-explore-organizations.mjs
//
// Reads Explore's own data and writes src/features/pr/explore-organizations.json, which
// scripts/seed-pr-directory.mjs loads into pr_organizations. Only public facts go in: names, the
// website a review was published on, how often each appears on Explore. No people, no emails.
//
//   - publications: the outlets of every review and context article in the press kits
//     (press-kits.json and the Top 10 in press-coverage.ts), with the domain they publish on;
//   - video channels of the press tours (Rotten Tomatoes, Entertainment Tonight, Variety…), folded
//     into one organization where a channel is a brand's second account ("Rotten Tomatoes
//     Trailers" is Rotten Tomatoes);
//   - studios and their groups (studios.json), streaming platforms (titles' `platform`), festivals.
// Check the kinds after a run: the keyword rules below guess studio, platform and broadcaster.

import { readFile, writeFile, mkdir } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const read = async (path) => readFile(new URL(path, root), "utf8");
const json = async (path) => JSON.parse(await read(path));

const kits = await json("src/features/explore/press-kits.json");
const coverageTs = await read("src/components/explore/press-coverage.ts");
const studios = (await json("src/features/explore/studios.json")).studios;
const festivals = (await json("src/features/explore/festivals.json")).festivals;
const africa = await json("src/features/explore/made-in-africa.json");

const slug = (s) =>
  s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100);

// A channel that is a brand's second account folds into the brand.
const ALIASES = {
  "deadline hollywood": "Deadline",
  "the av club": "The A.V. Club",
  "av club": "The A.V. Club",
  "warner bros entertainment": "Warner Bros.",
  "warner bros rewind": "Warner Bros.",
  "warner bros pictures": "Warner Bros.",
  "africaonnetflix": "Netflix",
  "netflix africa": "Netflix",
  "sony pictures entertainment": "Sony Pictures",
  "searchlight pictures": "Searchlight Pictures",
};
Object.assign(ALIASES, {
  "lionsgate movies": "Lionsgate",
  "paramount movies": "Paramount Pictures",
  "paramount plus": "Paramount+",
  "festival de cannes": "Cannes Film Festival",
  "festival-cannescom": "Cannes Film Festival",
  "berlinale - berlin international film festival": "Berlin International Film Festival",
  "berlinale": "Berlin International Film Festival",
  "tiff": "Toronto International Film Festival",
  "tribeca": "Tribeca Festival",
  "still watching netflix": "Netflix",
  "amazon prime video uk & ie": "Prime Video",
  "sony pics": "Sony Pictures",
});
// Where the keyword rules guess wrong.
const KIND_OVERRIDES = { Showmax: "platform", MultiChoice: "broadcaster", "Canal+": "broadcaster", ARTE: "broadcaster" };
// A second account of a brand ("Rotten Tomatoes TV", "Netflix España") folds into the brand.
const BRANDS = ["Rotten Tomatoes", "Fandango", "Netflix", "Prime Video", "Paramount Pictures", "Sony Pictures", "Universal Pictures", "Warner Bros.", "20th Century Studios", "NEON", "HBO Max", "Apple TV", "Disney"];
const SUFFIX = /\s+(?:classic trailers|trailers|interviews|rewind|movieclips|clips|extras|\(stream\)|behind-the-scenes.*|official|uk & ie|uk|us|usa|australia|nz|canada|india|malaysia|españa|singapore|africa|south africa|at home|classics)$/i;
const key = (name) => name.toLowerCase().replace(/[.'’]/g, "").replace(/\s+/g, " ").trim();
function canonical(name) {
  let trimmed = name.trim();
  for (let before; before !== trimmed; ) {
    before = trimmed;
    trimmed = trimmed.replace(SUFFIX, "").trim();
  }
  const alias = ALIASES[key(trimmed)] ?? ALIASES[key(name)];
  if (alias) return alias;
  const brand = BRANDS.find((b) => key(trimmed).startsWith(key(b) + " ") && !/\+$/.test(trimmed));
  return brand ?? trimmed;
}
// Brands that only appear as video channels: their own website, where it's certain.
const KNOWN_DOMAINS = {
  "Rotten Tomatoes": "rottentomatoes.com", Fandango: "fandango.com", Netflix: "netflix.com", "Prime Video": "primevideo.com",
  "Apple TV": "tv.apple.com", "HBO Max": "hbomax.com", Peacock: "peacocktv.com", MUBI: "mubi.com", Disney: "disney.com",
  "Warner Bros.": "warnerbros.com", "Sony Pictures": "sonypictures.com", "Universal Pictures": "universalpictures.com",
  "Paramount Pictures": "paramount.com", A24: "a24films.com", NEON: "neonrated.com", Lionsgate: "lionsgate.com",
  "Focus Features": "focusfeatures.com", "Searchlight Pictures": "searchlightpictures.com", "Entertainment Tonight": "etonline.com",
  "Toronto International Film Festival": "tiff.net", "Sundance Film Festival": "festival.sundance.org", "Cannes Film Festival": "festival-cannes.com",
  "Berlin International Film Festival": "berlinale.de", "Venice Film Festival": "labiennale.org", "Tribeca Festival": "tribecafilm.com",
  "Telluride Film Festival": "telluridefilmfestival.org", FESPACO: "fespaco.bf", "American Film Institute": "afi.com", "Film at Lincoln Center": "filmlinc.org",
};
// YouTube names collaborations "A and B" or "A and 2 more": split them when a part is a channel
// seen on its own; otherwise ("Kermode and Mayo's Take") the name stays whole.
const soloChannels = new Set();
for (const kit of Object.values(kits)) for (const v of kit.videos ?? []) if (v.channel && !/ and /.test(v.channel)) soloChannels.add(key(canonical(v.channel)));
function channelParts(channel) {
  if (!/ and /.test(channel)) return [channel];
  const parts = channel.split(/ and /).map((p) => p.trim()).filter((p) => p && !/^\d+ more$/.test(p));
  return parts.some((p) => soloChannels.has(key(canonical(p)))) ? parts : [channel.replace(/ and \d+ more$/, "")];
}

// Domains that host a review but aren't the outlet's own.
const NOT_OWN = /(^|\.)(archive\.org|proquest\.com|newspapers\.com|rottentomatoes\.com|metacritic\.com|wikipedia\.org|youtube\.com|google\.com|imdb\.com|jstor\.org)$/;
const hostOf = (href) => {
  try {
    return new URL(href).hostname.replace(/^www\./, "").replace(/:\d+$/, "");
  } catch {
    return null;
  }
};
// The registrable part: "au.variety.com" → "variety.com" (two labels, three for .co.uk and the like).
const baseDomain = (host) => {
  const parts = host.split(".");
  const n = /\.(co|com|org|net|ac|gov)\.[a-z]{2}$/.test(host) ? 3 : 2;
  return parts.slice(-n).join(".");
};

const STUDIO = /\b(pictures|studios?|films?|entertainment|warner|disney|universal|paramount|sony|lionsgate|a24|neon|searchlight|focus features|mgm|miramax|dreamworks|pixar|marvel|lucasfilm|blumhouse|annapurna|mubi|kino lorber|criterion|janus|gkids|magnolia|ifc|bleecker|roadside|cj enm|toho|studiocanal|pathé|gaumont|legendary|amblin|new line)\b/i;
const PLATFORM = /\b(netflix|prime video|amazon|apple tv|hulu|max|hbo|peacock|disney\+|showmax|paramount\+|fandango|tubi|crunchyroll|mubi)\b/i;
const BROADCAST = /\b(tonight|today|the daily show|late show|late night|tonight show|jimmy kimmel|bbc|cbs|nbc|abc|cnn|pbs|npr|sky|itv|channel 4|good morning|kbs|etalk|cbc|access hollywood|extra)\b/i;
const FESTIVAL = /\b(festival|tiff|sundance|cannes|berlinale|venice|tribeca|telluride|fespaco|sxsw|nyaff|nziff|afi fest|american film institute)\b/i;
const kindOf = (name, seenAs) => {
  if (FESTIVAL.test(name)) return "festival";
  if (PLATFORM.test(name)) return "platform";
  if (seenAs === "video" && BROADCAST.test(name)) return "broadcaster";
  if (seenAs === "video" && STUDIO.test(name)) return "studio";
  return "outlet";
};

const orgs = new Map(); // key → org
function add(rawName, { kind, host, seenAs, parent }) {
  const name = canonical(rawName);
  if (!name) return null;
  const k = key(name);
  let org = orgs.get(k);
  if (!org) {
    org = { slug: slug(name), name, kind: kind ?? kindOf(name, seenAs), domains: {}, reviews: 0, articles: 0, videos: 0, titles: new Set(), parent: parent ?? null };
    orgs.set(k, org);
  } else if (kind && org.kind === "outlet" && kind !== "outlet") {
    org.kind = kind;
  }
  if (host && !NOT_OWN.test(host)) {
    const d = baseDomain(host);
    org.domains[d] = (org.domains[d] ?? 0) + 1;
  }
  return org;
}

// Press kits: reviews, articles and press-tour videos.
for (const [title, kit] of Object.entries(kits)) {
  for (const r of kit.reviews ?? []) {
    const o = add(r.outlet, { host: hostOf(r.href), seenAs: "review" });
    if (o) {
      o.reviews++;
      o.titles.add(title);
    }
  }
  for (const a of kit.articles ?? []) {
    const o = add(a.outlet, { host: hostOf(a.href), seenAs: "article" });
    if (o) {
      o.articles++;
      o.titles.add(title);
    }
  }
  for (const v of kit.videos ?? []) {
    if (!v.channel) continue;
    for (const part of channelParts(v.channel)) {
      const o = add(part, { seenAs: "video" });
      if (o) {
      o.videos++;
      o.titles.add(title);
    }
    }
  }
}
// The Top 10, hand-made in press-coverage.ts: read its outlet / href / channel fields.
for (const m of coverageTs.matchAll(/outlet:\s*"([^"]+)"[^}]*?href:\s*"([^"]+)"/g)) {
  const o = add(m[1], { host: hostOf(m[2]), seenAs: "review" });
  if (o) o.reviews++;
}
for (const m of coverageTs.matchAll(/channel:\s*"([^"]+)"/g)) {
  for (const part of channelParts(m[1])) {
    const o = add(part, { seenAs: "video" });
    if (o) o.videos++;
  }
}

// Studios and the groups that own them.
for (const s of studios) {
  if (s.group) add(s.group, { kind: "studio" });
  add(s.name, { kind: "studio", parent: s.group ? slug(canonical(s.group)) : null });
}
// Streaming and release platforms on titles.
for (const t of africa.titles ?? []) {
  if (t.platform) add(t.platform, { kind: PLATFORM.test(t.platform) ? "platform" : "studio" });
}
// Festivals.
for (const f of festivals) add(f.name, { kind: "festival" });

const out = [...orgs.values()]
  .map((o) => {
    const domain = KNOWN_DOMAINS[o.name] ?? Object.entries(o.domains).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    const bits = [
      o.reviews && `${o.reviews} review${o.reviews === 1 ? "" : "s"}`,
      o.articles && `${o.articles} article${o.articles === 1 ? "" : "s"}`,
      o.videos && `${o.videos} press-tour video${o.videos === 1 ? "" : "s"}`,
    ].filter(Boolean);
    return {
      slug: o.slug,
      name: o.name,
      kind: KIND_OVERRIDES[o.name] ?? o.kind,
      domain,
      website: domain ? `https://${domain}` : null,
      parent: o.parent,
      onExplore: bits.length ? `On Explore: ${bits.join(", ")} across ${o.titles.size} title${o.titles.size === 1 ? "" : "s"}.` : null,
      weight: o.reviews * 3 + o.articles * 2 + o.videos,
    };
  })
  // Unique slugs (two names can fold to one).
  .filter((o, i, all) => all.findIndex((x) => x.slug === o.slug) === i)
  .sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name));

await mkdir(new URL("src/features/pr/", root), { recursive: true });
await writeFile(
  new URL("src/features/pr/explore-organizations.json", root),
  JSON.stringify({ $comment: "Written by scripts/build-pr-explore-organizations.mjs from Explore's data. Don't edit by hand: fix the rules in the script and run it again.", built: new Date().toISOString().slice(0, 10), organizations: out }, null, 1) + "\n",
);

const byKind = out.reduce((acc, o) => ((acc[o.kind] = (acc[o.kind] ?? 0) + 1), acc), {});
console.log(`${out.length} organizations`, byKind);
console.log("Top 15:", out.slice(0, 15).map((o) => `${o.name} (${o.kind}${o.domain ? `, ${o.domain}` : ""})`).join("; "));
