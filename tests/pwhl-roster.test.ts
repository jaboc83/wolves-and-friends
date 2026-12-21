import assert from "node:assert/strict";
import test from "node:test";
import {
  applyPwhlRosterExclusions,
  parsePwhlRoster,
  parsePwhlSchedule,
} from "../lib/feeds/special-team-data.ts";

const player = (name: string, playerId: string, birthdate: string) => ({
  prop: { name: { playerLink: playerId, seoName: name } },
  row: {
    name,
    position: "F",
    player_id: playerId,
    birthdate,
  },
});

test("PWHL roster parser uses current official sections and player links", () => {
  const roster = parsePwhlRoster(
    {
      teamName: "Minnesota Frost",
      seasonName: "2026-27 Pre-Season",
      roster: [
        {
          sections: [
            {
              title: "Forwards",
              data: [player("Maddy Christian", "358", "2003-12-24")],
            },
            {
              title: "Defenders",
              data: [player("Lee Stecklein", "24", "1994-04-23")],
            },
            {
              title: "Goalies",
              data: [player("Marlène Boissonnault", "166", "1997-06-19")],
            },
            { title: "Coaches", data: [player("Coach Name", "1", "")] },
          ],
        },
      ],
    },
    "2026-11-16T18:00:00Z",
  );

  assert.equal(roster?.source, "PWHL official roster");
  assert.equal(roster?.note, "2026-27 Pre-Season · checked 2026-11-16.");
  assert.deepEqual(
    roster?.groups.map((group) => group.position),
    ["Forwards", "Defenders", "Goaltenders"],
  );
  assert.equal(roster?.groups[0].players[0].name, "Maddy Christian");
  assert.equal(roster?.groups[0].players[0].age, 22);
  assert.equal(
    roster?.groups[0].players[0].url,
    "https://www.thepwhl.com/en/stats/player/358",
  );
});

test("PWHL roster parser rejects another team and an empty roster", () => {
  assert.equal(
    parsePwhlRoster({ teamName: "Boston Fleet", roster: [] }, "2026-11-16"),
    undefined,
  );
  assert.equal(
    parsePwhlRoster({ teamName: "Minnesota Frost", roster: [] }, "2026-11-16"),
    undefined,
  );
});

test("Frost keeps the verified opening roster during a season-feed rollover", async () => {
  const retainedPlayers = Array.from({ length: 25 }, (_, index) =>
    player(`Retained Player ${index + 1}`, String(index + 1), "2000-01-01"),
  );
  const releasedPlayers = [
    "Nara Elia",
    "Maddy Clough",
    "Maude Poulin-Labelle",
    "Ellie Kaiser",
    "Marlène Boissonnault",
  ].map((name, index) => player(name, String(index + 100), "2000-01-01"));
  const preseason = parsePwhlRoster(
    {
      teamName: "Minnesota Frost",
      seasonName: "2026-27 Pre-Season",
      roster: [
        {
          sections: [
            {
              title: "Forwards",
              data: [...retainedPlayers, ...releasedPlayers],
            },
          ],
        },
      ],
    },
    "2026-12-04T15:20:00Z",
  );
  assert.ok(preseason);
  const verified = applyPwhlRosterExclusions(
    preseason,
    new Set(releasedPlayers.map((entry) => entry.row.name)),
    25,
    "https://www.thepwhl.com/en/news/2026/december/04/official-roster",
    "25 players confirmed in the official Dec. 4 roster announcement.",
  );

  assert.equal(verified?.groups[0].players.length, 25);
  assert.equal(verified?.source, "PWHL official roster updates");
  assert.equal(verified?.url.includes("december/04"), true);
  assert.equal(
    verified?.groups[0].players.some((entry) => entry.name === "Nara Elia"),
    false,
  );
});

test("PWHL schedule parser recognizes branded expansion teams", () => {
  const schedule = parsePwhlSchedule(
    `<table>
      <tr><td>Sat, Dec 05</td><td>7:00 pm EST</td><td>Minnesota</td><td>San Jose Sea Lions</td><td>SAP Center | San Jose, CA</td></tr>
      <tr><td>Thu, Dec 10</td><td>10:00 pm EST</td><td>Minnesota</td><td>Vegas Vanguards</td><td>T-Mobile Arena | Las Vegas, NV</td></tr>
      <tr><td>Thu, Dec 31</td><td>8:00 pm EST</td><td>Hamilton Havoc</td><td>Minnesota</td><td>Grand Casino Arena | St. Paul, MN</td></tr>
      <tr><td>Thu, Feb 04</td><td>7:00 pm EST</td><td>Minnesota</td><td>Detroit Clutch</td><td>Little Caesars Arena | Detroit, MI</td></tr>
    </table>`,
    "2026-11-29T18:00:00Z",
  );

  assert.deepEqual(
    schedule.map((game) => game.name),
    [
      "Minnesota Frost at San Jose Sea Lions",
      "Minnesota Frost at Vegas Vanguards",
      "Hamilton Havoc at Minnesota Frost",
      "Minnesota Frost at Detroit Clutch",
    ],
  );
  assert.equal(schedule[0].date, "2026-12-05T19:00:00-05:00");
});

test("PWHL scores keep the official result when a later video repeats the game", () => {
  const games = parsePwhlSchedule(
    `<h2>Preseason</h2>
    <a href="/en/stats/game-center/367">
      <span>MINNESOTA FROST</span><span>3</span>
      <span>SAN JOSE SEA LIONS</span><span>1</span>
      <span>Sat, Dec 05</span><span>Final</span>
    </a>
    <a href="/en/videos/frost-sea-lions-highlights">
      Minnesota Frost vs. San Jose Sea Lions Game Highlights Dec 05
    </a>`,
    "2026-12-07T15:13:46Z",
    "https://www.thepwhl.com/en/scores",
  );

  assert.equal(games.length, 1);
  assert.equal(games[0].status, "Final");
  assert.equal(games[0].competitionNote, undefined);
  assert.equal(games[0].competitors[0].score, "3");
  assert.equal(games[0].competitors[1].score, "1");
  assert.equal(
    games[0].url,
    "https://www.thepwhl.com/en/stats/game-center/367",
  );
});
