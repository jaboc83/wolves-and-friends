// Minnesota Vikings: remove players ESPN still carries after official releases.
import type { TeamInfo } from "../../team-info/index";
import type { TeamServerHooks } from "../server-types";

const officialRoster = "https://www.vikings.com/team/players-roster/";
const stale2026Players = new Set([
  "Matt Lauter",
  "Dwight McGlothern Jr.",
  "Carson Wentz",
]);

export function reconcileVikingsRoster(info: TeamInfo) {
  if (info.season?.name !== "2026" || !info.depth) return;
  let removed = 0;
  const groups = info.depth.groups
    .map((group) => {
      const players = group.players.filter((player) => {
        const keep = !stale2026Players.has(player.name);
        if (!keep) removed += 1;
        return keep;
      });
      return { ...group, players };
    })
    .filter((group) => group.players.length);
  if (!removed) return;
  info.depth = {
    ...info.depth,
    groups,
    source: "ESPN + Minnesota Vikings official roster",
    url: officialRoster,
    note: "Players grouped by position and reconciled with the Vikings' official 2026 roster and transaction log.",
  };
}

export const vikingsServer: TeamServerHooks = {
  team: "vikings",
  loadTeamInfo: async ({ info }) => reconcileVikingsRoster(info),
};
