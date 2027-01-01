import assert from "node:assert/strict";
import test from "node:test";
import type { TeamInfo } from "../lib/team-info/index.ts";
import { reconcileVikingsRoster } from "../lib/teams/vikings/server.ts";
import { reconcileWildRoster } from "../lib/teams/wild/server.ts";
import { reconcileLoonsRoster } from "../lib/teams/loons/roster.ts";
import { reconcileTwinsRoster } from "../lib/teams/twins/roster.ts";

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
      position: "Quarterback",
      players: [{ name: "Carson Wentz", url: "https://www.espn.com/4" }],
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

test("Loons roster follows the official 2027 first-team decisions", () => {
  const info = teamInfo("2027 MLS", [
    {
      position: "Defender",
      players: [
        { name: "Michael Boxall", url: "https://www.espn.com/1" },
        { name: "Nicolás Romero", url: "https://www.espn.com/2" },
      ],
    },
    {
      position: "Midfielder",
      players: [
        { name: "Wil Trapp", url: "https://www.espn.com/3" },
        { name: "Alisa Randell", url: "https://www.espn.com/4" },
      ],
    },
  ]);
  reconcileLoonsRoster(info);
  reconcileLoonsRoster(info);
  const players = info.depth?.groups.flatMap((group) => group.players) || [];
  assert.equal(
    players.some((player) => player.name === "Michael Boxall"),
    false,
  );
  assert.equal(
    players.some((player) => player.name === "Alisa Randell"),
    false,
  );
  assert.equal(
    players.some((player) => player.name === "Wil Trapp"),
    true,
  );
  assert.equal(
    players.some((player) => player.name === "Britton Fischer"),
    true,
  );
  assert.equal(
    players.some((player) => player.name === "Aziel Jackson"),
    true,
  );
  assert.equal(
    players.filter((player) => player.name === "Cherrion Valerius").length,
    1,
  );
  assert.equal(info.depth?.source, "ESPN + Minnesota United roster decisions");
});

test("Twins roster follows the official 2027 40-man roster", () => {
  const info = teamInfo("2027", [
    {
      position: "Starting Pitcher",
      players: [{ name: "Mick Abel", url: "https://www.espn.com/1" }],
    },
    {
      position: "Relief Pitcher",
      players: [{ name: "Garrett Acton", url: "https://www.espn.com/2" }],
    },
  ]);
  reconcileTwinsRoster(info);
  reconcileTwinsRoster(info);
  const players = info.depth?.groups.flatMap((group) => group.players) || [];
  assert.equal(
    players.some((player) => player.name === "Garrett Acton"),
    false,
  );
  assert.equal(
    players.some((player) => player.name === "Taj Bradley"),
    true,
  );
  assert.equal(
    players.some((player) => player.name === "Dean Kremer"),
    true,
  );
  assert.equal(
    players.some((player) => player.name === "Joe Ryan"),
    true,
  );
  assert.equal(
    players.some((player) => player.name === "Kody Clemens"),
    true,
  );
  assert.equal(
    players.filter((player) => player.name === "Joe Ryan").length,
    1,
  );
  assert.equal(
    info.depth?.source,
    "ESPN + Minnesota Twins official 40-man roster",
  );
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

  const loons = teamInfo("2028 MLS", [
    {
      position: "Defender",
      players: [{ name: "Michael Boxall", url: "https://www.espn.com/3" }],
    },
  ]);
  reconcileLoonsRoster(loons);
  assert.equal(loons.depth?.groups[0].players.length, 1);

  const twins = teamInfo("2028", [
    {
      position: "Relief Pitcher",
      players: [{ name: "Garrett Acton", url: "https://www.espn.com/4" }],
    },
  ]);
  reconcileTwinsRoster(twins);
  assert.equal(twins.depth?.groups[0].players.length, 1);
});
