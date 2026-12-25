import type { TeamInfo } from "../../team-info/index.ts";

const officialRoster = "https://www.mlb.com/twins/roster/40-man";
const stale2027Players = new Set(["Garrett Acton"]);
const confirmed2027Players = [
  ["Starting Pitcher", "Taj Bradley", "taj-bradley-671737"],
  ["Starting Pitcher", "Dean Kremer", "dean-kremer-665152"],
  ["Starting Pitcher", "Joe Ryan", "joe-ryan-657746"],
  ["First Baseman", "Kody Clemens", "kody-clemens-665019"],
] as const;

export function reconcileTwinsRoster(info: TeamInfo) {
  if (!/^2027(?:\s|$)/.test(info.season?.name || "") || !info.depth) return;
  const groups = info.depth.groups
    .map((group) => ({
      ...group,
      players: group.players.filter(
        (player) => !stale2027Players.has(player.name),
      ),
    }))
    .filter((group) => group.players.length);
  const names = new Set(
    groups.flatMap((group) => group.players.map((player) => player.name)),
  );
  for (const [position, name, slug] of confirmed2027Players) {
    if (names.has(name)) continue;
    let group = groups.find((entry) => entry.position === position);
    if (!group) {
      group = { position, players: [] };
      groups.push(group);
    }
    group.players.push({ name, url: `https://www.mlb.com/player/${slug}` });
  }
  info.depth = {
    ...info.depth,
    groups,
    source: "ESPN + Minnesota Twins official 40-man roster",
    url: officialRoster,
    note: "Players grouped by position and reconciled with the Twins' official 2027 40-man roster.",
  };
}
