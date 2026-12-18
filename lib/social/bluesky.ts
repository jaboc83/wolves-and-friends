// Parses public Bluesky posts into filtered, team-tagged social stories.
import type { Story } from "../feeds/feed-types";
import { TEAM_IDS, type TeamId } from "../teams/teams.ts";
import { wolvesProviders } from "../teams/wolves/providers.ts";
import { blueskyImageUrl } from "./bluesky-images.ts";
import { parseBlueskyQuote, type BlueskyEmbed } from "./bluesky-quote.ts";
import { socialQueue, SOCIAL_QUEUE_LIMIT } from "./social-queue.ts";
type BlueskyPost = {
  record?: { text?: string; reply?: unknown; createdAt?: string };
  author?: { handle?: string; displayName?: string; avatar?: string };
  labels?: { val?: string }[];
  uri?: string;
  embed?: BlueskyEmbed;
};
type BlueskyFeedItem = { post?: BlueskyPost; reason?: unknown };
type BlueskyResponse = {
  feed?: BlueskyFeedItem[];
  posts?: BlueskyPost[];
  cursor?: string;
};
export const wolvesList = wolvesProviders.bluesky.list;
const wolvesPattern = wolvesProviders.bluesky.pattern;
export function parseBlueskyFeed(
  json: BlueskyResponse,
  team: TeamId = TEAM_IDS.WOLVES,
  pattern: RegExp = wolvesPattern,
): Story[] {
  return (json.feed || []).flatMap((item) => {
    const p = item.post,
      r = p?.record,
      a = p?.author;
    if (
      !r ||
      r.reply ||
      item.reason ||
      !a?.handle ||
      p.labels?.some(
        (l) =>
          typeof l.val === "string" &&
          ["!hide", "!warn", "porn", "sexual", "graphic-media"].includes(l.val),
      )
    )
      return [];
    const quotedPost = parseBlueskyQuote(p.embed);
    const title = String(r.text || "").trim();
    const context =
      title +
      " " +
      (p.embed?.external?.title || "") +
      " " +
      (quotedPost?.text || p.embed?.record?.value?.text || "") +
      " " +
      (quotedPost?.linkTitle || "");
    if (
      !pattern.test(context) ||
      !title ||
      typeof r.createdAt !== "string" ||
      !Number.isFinite(Date.parse(r.createdAt))
    )
      return [];
    const key = p.uri?.split("/").pop();
    if (!key) return [];
    const url =
      "https://bsky.app/profile/" +
      encodeURIComponent(a.handle) +
      "/post/" +
      encodeURIComponent(key);
    const embed =
      p.embed?.$type === "app.bsky.embed.recordWithMedia#view"
        ? p.embed.media
        : p.embed;
    const images: NonNullable<Story["images"]> =
      embed?.$type === "app.bsky.embed.images#view"
        ? (embed.images || []).slice(0, 4).flatMap((image) => {
            const src = blueskyImageUrl(image.thumb || image.fullsize, "photo");
            if (!src) return [];
            const width = Number(image.aspectRatio?.width),
              height = Number(image.aspectRatio?.height);
            return [
              {
                src,
                alt: String(image.alt || "Photo attached to Bluesky post"),
                ...(width > 0 &&
                height > 0 &&
                Number.isFinite(width) &&
                Number.isFinite(height)
                  ? { width, height }
                  : {}),
              },
            ];
          })
        : [];
    return [
      {
        id: url,
        url,
        title,
        date: r.createdAt,
        source: "Bluesky · " + (a.displayName?.trim() || a.handle),
        teams: [team],
        kind: "social",
        avatar: blueskyImageUrl(a.avatar, "avatar"),
        ...(quotedPost ? { quotedPost } : {}),
        ...(images.length ? { images } : {}),
      },
    ];
  });
}
async function wolvesBlueskySource(url: string, limit: number) {
  const stories: Story[] = [];
  let cursor = "";
  for (let page = 0; page < 5; page++) {
    const r = await fetch(
      url +
        "&limit=100" +
        (cursor ? "&cursor=" + encodeURIComponent(cursor) : ""),
      { signal: AbortSignal.timeout(10000) },
    );
    if (!r.ok) throw Error("Bluesky feed unavailable");
    const json = (await r.json()) as BlueskyResponse;
    stories.push(...parseBlueskyFeed(json));
    const next = json.cursor || "";
    if (
      !next ||
      next === cursor ||
      socialQueue(stories, limit).length >= limit
    )
      break;
    cursor = next;
  }
  return socialQueue(stories, limit);
}

export async function wolvesBluesky(limit = SOCIAL_QUEUE_LIMIT) {
  const api = "https://public.api.bsky.app/xrpc/app.bsky.feed.";
  const results = await Promise.allSettled([
    wolvesBlueskySource(
      api + "getListFeed?list=" + encodeURIComponent(wolvesList),
      limit,
    ),
    ...wolvesProviders.bluesky.authors.map((actor) =>
      wolvesBlueskySource(
        api +
          "getAuthorFeed?actor=" +
          encodeURIComponent(actor) +
          "&filter=posts_no_replies",
        limit,
      ),
    ),
  ]);
  if (results.every((result) => result.status === "rejected"))
    throw Error("Bluesky feed unavailable");
  return socialQueue(
    results.flatMap((result) =>
      result.status === "fulfilled" ? result.value : [],
    ),
    limit,
  );
}

export async function taggedBluesky(team: TeamId, tag: string) {
  const stories: Story[] = [];
  let cursor = "";
  const pattern = new RegExp(
    tag.replace(/^#/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    "i",
  );
  for (let page = 0; page < 3; page++) {
    const r = await fetch(
      "https://api.bsky.app/xrpc/app.bsky.feed.searchPosts?q=" +
        encodeURIComponent(tag) +
        "&sort=latest&limit=100" +
        (cursor ? "&cursor=" + encodeURIComponent(cursor) : ""),
      { signal: AbortSignal.timeout(10000) },
    );
    if (!r.ok) {
      if (stories.length) break;
      throw Error("Bluesky search unavailable");
    }
    const json = (await r.json()) as BlueskyResponse;
    stories.push(
      ...parseBlueskyFeed(
        { feed: (json.posts || []).map((post) => ({ post })) },
        team,
        pattern,
      ),
    );
    const next = json.cursor || "";
    if (
      !next ||
      next === cursor ||
      socialQueue(stories).length >= SOCIAL_QUEUE_LIMIT
    )
      break;
    cursor = next;
  }
  return socialQueue(stories);
}
