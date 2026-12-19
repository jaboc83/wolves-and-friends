// The Worker is the default build. Vite defines these only for GitHub Pages.
declare const __WOLVES_PAGES__: boolean | undefined;
declare const __WOLVES_PAGES_COMMIT__: string | undefined;

export const pagesMode =
  typeof __WOLVES_PAGES__ !== "undefined" && __WOLVES_PAGES__;
export const pagesCommit =
  typeof __WOLVES_PAGES_COMMIT__ !== "undefined" ? __WOLVES_PAGES_COMMIT__ : "";

export function pagesImage(src: string): string | undefined {
  if (/^\/logos\/[A-Za-z0-9_./-]+$/.test(src) && !src.split("/").includes(".."))
    return "." + src;
  if (/^\.\/data\/media\/[a-f0-9]+\.(?:png|jpe?g|webp|gif|avif)$/.test(src))
    return src;
  return undefined;
}

const coreFiles: Readonly<Record<string, string>> = {
  "/api/pages-meta": "meta",
  "/api/news": "news",
  "/api/schedules": "schedules",
  "/api/team-info": "team-info",
  "/api/videos": "videos",
  "/api/march-madness": "march-madness",
};

export function publishedFeedPath(request: string): string | undefined {
  const url = new URL(request, "https://pages.invalid");
  if (url.origin !== "https://pages.invalid") return undefined;
  const core = coreFiles[url.pathname];
  if (core) return "./data/" + core + ".json";
  if (url.pathname === "/api/roster-stats") {
    const batch = url.searchParams.get("batch");
    if (url.searchParams.get("manifest") === "1")
      return "./data/roster-stats/manifest.json";
    if (batch && /^\d{1,4}$/.test(batch))
      return "./data/roster-stats/" + batch + ".json";
  }
  if (url.pathname === "/api/roster-salaries") {
    const team = url.searchParams.get("team");
    if (team && /^[a-z0-9-]+$/.test(team))
      return "./data/roster-salaries/" + team + ".json";
  }
  if (url.pathname === "/api/league-news") {
    const league = url.searchParams.get("league");
    if (league && /^[a-z]+\/[a-z0-9.-]+$/.test(league))
      return "./data/league-news/" + league.replace("/", "-") + ".json";
  }
  return undefined;
}

export function publicFeed(request: string, options?: RequestInit) {
  const path = pagesMode ? publishedFeedPath(request) : request;
  if (!path) return Promise.resolve(new Response(null, { status: 503 }));
  return fetch(path, {
    ...options,
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
}
