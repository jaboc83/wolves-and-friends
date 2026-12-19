// Public team and tournament YouTube videos, fetched server-side.
import { socialFeedQueue } from "../../../lib/social/social-queue";
import type { Story } from "../../../lib/feeds/feed-types";
import { marchMadnessVideos, officialYoutubePosts } from "../../../lib/feeds/youtube";
type VideoData = {
  posts: Story[];
  marchVideos: Story[];
  youtubeUnavailable: string[];
  checked: string;
};
let cached: VideoData | null = null;
let inflight: Promise<VideoData> | null = null;

async function collect(): Promise<VideoData> {
  const posts: Story[] = [];
  let youtubeUnavailable: string[] = [];
  let marchVideos: Story[] = [];
  await Promise.all([
    marchMadnessVideos().then((videos) => {
      marchVideos = videos;
    }),
    officialYoutubePosts().then((data) => {
      posts.push(...data.posts);
      youtubeUnavailable = data.unavailable;
    }),
  ]);
  const merged = [...posts, ...(cached?.posts || [])];
  return {
    posts: socialFeedQueue(merged),
    marchVideos: marchVideos.length ? marchVideos : cached?.marchVideos || [],
    youtubeUnavailable,
    checked: new Date().toISOString(),
  };
}

export async function GET(request: Request) {
  const force = new URL(request.url).searchParams.get("refresh") === "1";
  if (force || !cached || Date.now() - Date.parse(cached.checked) >= 60000) {
    // The larger shared queue is fetched once, never personalized by read state.
    if (!inflight)
      inflight = collect()
        .then((data) => (cached = data))
        .finally(() => {
          inflight = null;
        });
    await inflight;
  }
  return Response.json(cached, {
    headers: { "Cache-Control": "public, max-age=0, s-maxage=60" },
  });
}
