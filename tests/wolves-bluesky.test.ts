import assert from "node:assert/strict";
import test from "node:test";
import { wolvesBluesky } from "../lib/social/bluesky.ts";

const sarah = "nbasarah.bsky.social";
const post = (key: string, text: string, handle = sarah, day = 17) => ({
  post: {
    uri: "at://did:plc:example/app.bsky.feed.post/" + key,
    author: { handle },
    record: { text, createdAt: `2026-12-${day}T12:00:00Z` },
  },
});

test("Wolves Bluesky merges Sarah Todd's author feed with the list, filters and deduplicates", async (t) => {
  const shared = post("shared", "Timberwolves game notes");
  const calls: URL[] = [];
  t.mock.method(globalThis, "fetch", async (input: string) => {
    const url = new URL(input);
    calls.push(url);
    const feed = url.pathname.endsWith("getAuthorFeed")
      ? [
          shared,
          post("sarah", "Anthony Edwards injury update"),
          post("unrelated", "My favorite breakfast"),
          { ...post("repost", "Wolves"), reason: {} },
        ]
      : [shared, post("list", "Wolves practice", "writer.bsky.social", 16)];
    return Response.json({ feed });
  });

  const stories = await wolvesBluesky();
  assert.equal(calls.length, 2);
  const authorCall = calls.find((url) => url.pathname.endsWith("getAuthorFeed"));
  assert.equal(authorCall?.searchParams.get("actor"), sarah);
  assert.equal(authorCall?.searchParams.get("filter"), "posts_no_replies");
  assert.deepEqual(stories.map((story) => story.url.split("/").pop()).sort(), [
    "list",
    "sarah",
    "shared",
  ]);
  assert.ok(stories.every((story) => story.teams[0] === "wolves"));
  assert.equal(stories.at(-1)?.url.split("/").pop(), "list");
});

test("Wolves Bluesky keeps the available feed when another source fails", async (t) => {
  t.mock.method(globalThis, "fetch", async (input: string) =>
    input.includes("getAuthorFeed")
      ? Response.json({ feed: [post("sarah", "Wolves update")] })
      : new Response(null, { status: 503 }),
  );
  assert.equal((await wolvesBluesky()).length, 1);
});
