// Prefer ESPN team pages for teams identified by an ESPN game feed.
import { teams, type TeamId } from "./teams";
import { teamWikipediaUrl } from "./team-wikipedia";
import { pwhlTeamUrl } from "./pwhl-team-url";
import { espnTeamUrl } from "./espn-team-url";

const officialSoccerUrls: Record<string, string> = {
  "Minnesota United": "https://www.mnufc.com/",
};

const normalize = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

function officialSoccerUrl(teamId: TeamId, name?: string, ownTeam = false) {
  const team = teams.find((candidate) => candidate.id === teamId);
  if (!team?.league.startsWith("soccer/")) return undefined;

  if (ownTeam || name === team.name || name === team.short) {
    const ownUrl = officialSoccerUrls[team.name];
    if (ownUrl) return ownUrl;
  }

  const normalizedName = normalize(name || "");
  return Object.entries(officialSoccerUrls).find(([club]) => {
    const normalizedClub = normalize(club);
    return (
      normalizedName === normalizedClub ||
      normalizedName.startsWith(normalizedClub + " ")
    );
  })?.[1];
}

export function gameTeamUrl(
  teamId: TeamId,
  name?: string,
  ownTeam = false,
  teamUrl?: string,
) {
  const team = teams.find((candidate) => candidate.id === teamId);
  const league = team?.league || "";
  if (teamId === "frost") {
    const pwhlUrl = pwhlTeamUrl(name, ownTeam);
    if (pwhlUrl) return pwhlUrl;
  }
  const officialUrl = officialSoccerUrl(teamId, name, ownTeam);
  if (officialUrl) return officialUrl;

  const espnUrl = espnTeamUrl(league, {
    links: teamUrl ? [{ href: teamUrl }] : [],
    abbreviation: ownTeam ? team?.espn : undefined,
    displayName: ownTeam ? team?.name : name,
  });
  if (espnUrl) return espnUrl;
  return teamWikipediaUrl(teamId, name, ownTeam);
}
