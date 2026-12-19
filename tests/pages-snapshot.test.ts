import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  snapshotGame,
  snapshotTournament,
  verifyCore,
} from "../scripts/pages-snapshot.mjs";

const at = Date.parse("2026-12-18T02:00:00Z");
const scheduled = {
  date: "2026-12-18T01:00:00Z",
  state: "in",
  status: "3rd quarter",
  odds: { details: "MIN -2" },
  competitors: [{ name: "Minnesota", score: "90", winner: true }],
  url: "https://www.espn.com/nba/game/_/gameId/1234",
};

test("Pages publishes final results and game links, not in-progress scores or odds", () => {
  const live = snapshotGame(scheduled, at);
  assert.equal(live.status, "Result pending");
  assert.equal(live.url, scheduled.url);
  assert.equal(live.competitors[0]?.score, "");
  assert.equal(live.competitors[0]?.winner, false);
  assert.equal("odds" in live, false);
  assert.equal(
    snapshotGame({ ...scheduled, state: "post" }, at).competitors[0]?.score,
    "90",
  );
  assert.equal(
    snapshotGame({ ...scheduled, state: "pre", status: "Postponed" }, at)
      .status,
    "Postponed",
  );
});

test("Pages bracket does not preserve an in-progress score or provisional winner", () => {
  const games = [
    {
      completed: false,
      status: "2nd half",
      date: scheduled.date,
      teams: scheduled.competitors,
    },
    {
      completed: true,
      status: "Final",
      date: scheduled.date,
      teams: scheduled.competitors,
    },
  ];
  const result = snapshotTournament({ games }, at);
  assert.equal(result.games[0]?.status, "Result pending");
  assert.equal("score" in result.games[0]!.teams[0]!, false);
  assert.equal(result.games[0]?.teams[0]?.winner, false);
  assert.deepEqual(result.games[1], games[1]);
});

test("empty core refresh failures cannot replace a published Pages snapshot", () => {
  const news = {
    stories: [{}],
    health: [{ name: "News", status: "ok", count: 1 }],
  };
  const schedule = {
    games: [scheduled],
    health: [{ name: "ESPN scores · Wolves", status: "ok", count: 1 }],
  };
  assert.doesNotThrow(() => verifyCore(news, schedule));
  assert.throws(
    () => verifyCore({ ...news, stories: [] }, schedule),
    /news sources/,
  );
  assert.throws(
    () =>
      verifyCore(news, {
        ...schedule,
        health: [{ name: "Wolves injury report", status: "ok", count: 2 }],
      }),
    /schedule source/,
  );
});
