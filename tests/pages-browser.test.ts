import assert from "node:assert/strict";
import test from "node:test";
import { pagesImage, publishedFeedPath } from "../lib/browser/pages-mode.ts";

test("Pages maps feed requests to subpath-relative files and discards query preferences", () => {
  assert.equal(publishedFeedPath("/api/news?team=wolves"), "./data/news.json");
  assert.equal(
    publishedFeedPath("/api/videos?refresh=1"),
    "./data/videos.json",
  );
  assert.equal(
    publishedFeedPath("/api/league-news?league=basketball%2Fnba"),
    "./data/league-news/basketball-nba.json",
  );
  assert.equal(
    publishedFeedPath("/api/roster-stats?batch=27&version=123"),
    "./data/roster-stats/27.json",
  );
  assert.equal(
    publishedFeedPath("/api/roster-salaries?team=loons"),
    "./data/roster-salaries/loons.json",
  );
  for (const path of [
    "/api/odds",
    "/api/scores",
    "/api/roster-stats?batch=../index",
    "https://www.espn.com/api/news",
  ])
    assert.equal(publishedFeedPath(path), undefined);
});

test("Pages renders only bundled image files", () => {
  assert.equal(
    pagesImage("/logos/wolves-friends-neutral.png"),
    "./logos/wolves-friends-neutral.png",
  );
  assert.equal(pagesImage("./data/media/1a2b.webp"), "./data/media/1a2b.webp");
  for (const src of [
    "/api/team-logo?id=1",
    "//espn.com/image.png",
    "https://example.com/logo.png",
    "/logos/../data/private",
  ])
    assert.equal(pagesImage(src), undefined);
});
