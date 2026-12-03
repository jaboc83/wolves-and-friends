// Builds NBA.com box score links by matching ESPN games to NBA's public schedule.
type NbaTeam = { teamName?: string; teamTricode?: string };
type NbaGame = {
  gameId?: string;
  gameCode?: string;
  awayTeam?: NbaTeam;
  homeTeam?: NbaTeam;
};
type NbaSchedule = {
  leagueSchedule?: { gameDates?: { games?: NbaGame[] }[] };
};

// NBA's gameCode date is the Eastern game date, so late tipoffs can fall on the next UTC day.
function easternDay(iso: string) {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return undefined;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(time)
    .replace(/-/g, "");
}

export function nbaBoxScoreUrl(
  schedule: unknown,
  game: { date: string; competitors: { name: string }[] },
): string | undefined {
  const [away, home] = game.competitors;
  const day = easternDay(game.date);
  if (!day || !away?.name || !home?.name) return undefined;
  const games = (schedule as NbaSchedule | undefined)?.leagueSchedule?.gameDates
    ?.flatMap((d) => d.games || [])
    .filter((g) => g.gameCode?.startsWith(day + "/"));
  const match = games?.find(
    (g) =>
      g.awayTeam?.teamName === away.name && g.homeTeam?.teamName === home.name,
  );
  const awayCode = match?.awayTeam?.teamTricode;
  const homeCode = match?.homeTeam?.teamTricode;
  // IDs and tricodes are placed in a URL, so accept only their expected shapes.
  if (
    !match?.gameId ||
    !/^\d{10}$/.test(match.gameId) ||
    !awayCode ||
    !homeCode ||
    !/^[A-Z]{2,3}$/.test(awayCode) ||
    !/^[A-Z]{2,3}$/.test(homeCode)
  )
    return undefined;
  return `https://www.nba.com/game/${awayCode.toLowerCase()}-vs-${homeCode.toLowerCase()}-${match.gameId}/box-score`;
}
