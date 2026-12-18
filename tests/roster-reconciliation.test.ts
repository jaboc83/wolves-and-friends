import assert from "node:assert/strict";
import test from "node:test";
import type { TeamInfo } from "../lib/team-info/index.ts";
import { reconcileVikingsRoster } from "../lib/teams/vikings/server.ts";
import { reconcileWildRoster } from "../lib/teams/wild/server.ts";

const teamInfo = (
  season: string,
  groups: NonNullable<TeamInfo["depth"]>["groups"],
): TeamInfo => ({
  id: "wild",
  tables: [],
  unavailable: [],
  season: {
    name: season,
    start: "2026-01-01",
    end: "2027-12-31",
    source: "ESPN season calendar",
    url: "https://www.espn.com/schedule",
  },
  depth: {
    label: "Roster",
    groups,
    source: "ESPN",
    url: "https://www.espn.com/roster",
    checked: "2026-12-18T15:00:00Z",
  },
});

test("Wild roster keeps the officially recalled Tyler Pitlick", () => {
  const info = teamInfo("2026-27", [
    {
      position: "Center",
      players: [{ name: "Joel Eriksson Ek", url: "https://www.espn.com/1" }],
    },
  ]);
  reconcileWildRoster(info);
  reconcileWildRoster(info);
  assert.deepEqual(
    info.depth?.groups[0].players.map((player) => player.name),
    ["Joel Eriksson Ek", "Tyler Pitlick"],
  );
  assert.equal(info.depth?.source, "ESPN + Minnesota Wild transactions");
});

test("Vikings roster removes players absent from the official 2026 roster", () => {
  const info = teamInfo("2026", [
    {
      position: "Tight End",
      players: [
        { name: "T.J. Hockenson", url: "https://www.espn.com/1" },
        { name: "Matt Lauter", url: "https://www.espn.com/2" },
      ],
    },
    {
      position: "Cornerback",
      players: [
        { name: "Dwight McGlothern Jr.", url: "https://www.espn.com/3" },
      ],
    },
  ]);
  reconcileVikingsRoster(info);
  assert.deepEqual(info.depth?.groups, [
    {
      position: "Tight End",
      players: [{ name: "T.J. Hockenson", url: "https://www.espn.com/1" }],
    },
  ]);
  assert.equal(info.depth?.source, "ESPN + Minnesota Vikings official roster");
});

test("roster reconciliations do not leak into later seasons", () => {
  const wild = teamInfo("2027-28", [
    {
      position: "Center",
      players: [{ name: "Joel Eriksson Ek", url: "https://www.espn.com/1" }],
    },
  ]);
  reconcileWildRoster(wild);
  assert.equal(wild.depth?.groups[0].players.length, 1);

  const vikings = teamInfo("2027", [
    {
      position: "Tight End",
      players: [{ name: "Matt Lauter", url: "https://www.espn.com/2" }],
    },
  ]);
  reconcileVikingsRoster(vikings);
  assert.equal(vikings.depth?.groups[0].players.length, 1);
});
