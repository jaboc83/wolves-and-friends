import assert from "node:assert/strict";
import test from "node:test";
import { nbaBoxScoreUrl } from "../lib/feeds/nba-box-scores.ts";

const schedule = {
  leagueSchedule: {
    gameDates: [
      {
        games: [
          {
            gameId: "0022600335",
            gameCode: "20261202/MINLAC",
            awayTeam: { teamName: "Timberwolves", teamTricode: "MIN" },
            homeTeam: { teamName: "Clippers", teamTricode: "LAC" },
          },
          {
            gameId: "0022600999",
            gameCode: "20261203/MINLAC",
            awayTeam: { teamName: "Timberwolves", teamTricode: "MIN" },
            homeTeam: { teamName: "Clippers", teamTricode: "LAC" },
          },
          {
            gameId: "12345",
            gameCode: "20261204/MINLAL",
            awayTeam: { teamName: "Timberwolves", teamTricode: "MIN" },
            homeTeam: { teamName: "Lakers", teamTricode: "LAL" },
          },
        ],
      },
    ],
  },
};

const game = (date: string, home: string) => ({
  date,
  competitors: [
    { name: "Timberwolves" },
    { name: home },
  ],
});

test("builds an NBA box score URL from the matching Eastern game date", () => {
  assert.equal(
    nbaBoxScoreUrl(schedule, game("2026-12-02T23:00:00Z", "Clippers")),
    "https://www.nba.com/game/min-vs-lac-0022600335/box-score",
  );
});

test("matches a late-evening Eastern tipoff that falls on the next UTC day", () => {
  assert.equal(
    nbaBoxScoreUrl(schedule, game("2026-12-04T01:30:00Z", "Clippers")),
    "https://www.nba.com/game/min-vs-lac-0022600999/box-score",
  );
});

test("returns nothing when no NBA game matches", () => {
  assert.equal(
    nbaBoxScoreUrl(schedule, game("2026-12-02T23:00:00Z", "Lakers")),
    undefined,
  );
});

test("rejects NBA IDs that are not ten digits", () => {
  assert.equal(
    nbaBoxScoreUrl(schedule, game("2026-12-04T23:00:00Z", "Lakers")),
    undefined,
  );
});
