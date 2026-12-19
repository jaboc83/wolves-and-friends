// Parses official club calendars and merges their fixtures with provider schedules.
import type { Game } from "./feed-types";
import { loonsProviders } from "../teams/loons/providers";
function zonedDate(v: string, zone: string) {
  const m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/);
  if (!m) return "";
  const n = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  if (v.endsWith("Z")) return new Date(n).toISOString();
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    timeZoneName: "longOffset",
  }).formatToParts(new Date(n));
  const o = parts
    .find((p) => p.type === "timeZoneName")
    ?.value.match(/GMT([+-])(\d{2}):(\d{2})/);
  const offset = o ? (o[1] === "+" ? 1 : -1) * (+o[2] * 60 + +o[3]) * 60000 : 0;
  return new Date(n - offset).toISOString();
}
export function parseLoonsCalendar(ics: string, checked: string): Game[] {
  const unfolded = ics.replace(/\r?\n[ \t]/g, "");
  return (unfolded.match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g) || []).flatMap(
    (b) => {
      const start = b.match(/DTSTART(?:;TZID=([^:\r\n]+))?:(.+)/);
      const summary = b.match(/SUMMARY:(.+)/)?.[1].trim() || "";
      const sides = summary.split(/\s+vs\.?\s+/i);
      const date = start
        ? zonedDate(start[2].trim(), start[1] || "America/Chicago")
        : "";
      if (!date || sides.length !== 2 || Date.parse(date) < Date.parse(checked))
        return [];
      return [
        {
          id: "loons-calendar-" + (b.match(/UID:(.+)/)?.[1].trim() || date),
          team: "loons",
          name: summary,
          date,
          status: "Scheduled",
          state: "pre",
          league: "MLS",
          venue: (b.match(/LOCATION:(.+)/)?.[1] || "")
            .replace(/\\,/g, ",")
            .trim(),
          broadcast: "",
          url: loonsProviders.urls.schedulePage,
          sourceName: "Official MNUFC calendar",
          sourceChecked: checked,
          competitors: sides.map((name, i) => ({
            name: name === "MNUFC" ? "Minnesota United" : name,
            homeAway: i === 0 ? "home" : "away",
            score: "",
            winner: false,
          })),
        },
      ];
    },
  );
}
export function mergeOfficial(games: Game[], official: Game[]) {
  for (const g of official) {
    const index = games.findIndex(
      (old) =>
        old.team === g.team &&
        Math.abs(Date.parse(old.date) - Date.parse(g.date)) < 18 * 3600000,
    );
    if (index < 0) games.push(g);
    else if (games[index].state === "pre")
      games[index] = {
        ...g,
        competitors: g.competitors.map((p) => {
          const old = games[index].competitors.find(
            (c) => c.homeAway === p.homeAway,
          );
          return {
            ...p,
            record: old?.record,
            teamId: p.teamId ?? old?.teamId,
            teamUrl: p.teamUrl ?? old?.teamUrl,
          };
        }),
        id: games[index].id,
        boxUrl: games[index].boxUrl,
        url: games[index].url || g.url,
      };
  }
}

export function mergeFallbackGames(games: Game[], fallback: Game[]) {
  for (const game of fallback) {
    const duplicate = games.some(
      (current) =>
        current.id === game.id ||
        (current.team === game.team &&
          Math.abs(Date.parse(current.date) - Date.parse(game.date)) <
            3 * 3600000),
    );
    if (!duplicate) games.push(game);
  }
}
