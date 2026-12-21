import type { TeamInfo } from "../../team-info/index.ts";

const officialRosterDecisions =
  "https://www.mnufc.com/news/minnesota-united-announces-2026-end-of-season-roster-decisions";
const stale2027Players = new Set([
  "Alec Smir",
  "Michael Boxall",
  "Kyle Duncan",
  "D.J. Taylor",
  "Julian Gressel",
  "Jordan Adebayo-Smith",
  "Alisa Randell",
  "Troy Putt",
]);
const confirmed2027Players = [
  ["Defender", "Britton Fischer", "britton-fischer"],
  ["Defender", "Devin Padelford", "devin-padelford"],
  ["Defender", "Cherrion Valerius", "cherrion-valerius"],
  ["Midfielder", "Kenyel Michel", "kenyel-michel"],
  ["Forward", "Aziel Jackson", "aziel-jackson"],
  ["Forward", "Darius Randell", "darius-randell"],
] as const;

export function reconcileLoonsRoster(info: TeamInfo) {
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
    group.players.push({
      name,
      url: `https://www.mnufc.com/players/${slug}/`,
    });
  }
  info.depth = {
    ...info.depth,
    groups,
    source: "ESPN + Minnesota United roster decisions",
    url: officialRosterDecisions,
    note: "First-team players reconciled with Minnesota United's official 2027 roster decisions and subsequent Wil Trapp renewal.",
  };
}
