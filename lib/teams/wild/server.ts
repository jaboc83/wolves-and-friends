// Minnesota Wild: reconcile short-lived NHL transactions that lag ESPN's roster.
import type { TeamInfo } from "../../team-info/index";
import type { TeamServerHooks } from "../server-types";

const officialRosterUpdate =
  "https://www.nhl.com/wild/news/topic/transactions/minnesota-wild-recalls-forward-tyler-pitlick-from-iowa-121226";

export function reconcileWildRoster(info: TeamInfo) {
  if (info.season?.name !== "2026-27" || !info.depth) return;
  const players = info.depth.groups.flatMap((group) => group.players);
  if (players.some((player) => player.name === "Tyler Pitlick")) return;
  const centers = info.depth.groups.find(
    (group) => group.position === "Center",
  );
  if (!centers) return;
  centers.players.push({
    name: "Tyler Pitlick",
    url: "https://www.espn.com/nhl/player/_/id/5526/tyler-pitlick",
  });
  info.depth = {
    ...info.depth,
    source: "ESPN + Minnesota Wild transactions",
    url: officialRosterUpdate,
    note: "Players grouped by position. Tyler Pitlick retained from the official Dec. 12 recall while ESPN's team roster catches up.",
  };
}

export const wildServer: TeamServerHooks = {
  team: "wild",
  loadTeamInfo: async ({ info }) => reconcileWildRoster(info),
};
