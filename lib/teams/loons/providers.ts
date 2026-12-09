// Minnesota United (Loons): server-only provider config.
import type { TeamProviders } from "../team-types";

export const loonsProviders = {
  team: "loons",
  newsFeeds: [
    {
      name: "Pioneer Press · MNUFC",
      url: "https://www.twincities.com/tag/minnesota-united/feed/",
    },
    {
      name: "The Athletic",
      url: "https://www.nytimes.com/athletic/rss/football/mnufc/",
    },
  ],
  youtube: { name: "Minnesota United FC", channel: "UCnFoCifXR_Qp5iXhK73-kjQ" },
  socialTags: ["#MNUFC"],
  espnTeamId: "17362",
  powerRankingSource: "simmons-mls",
  urls: {
    salary: "https://www.mlsplayers.org/salary-guide",
    // `{year}` is replaced with the published season year.
    officialCalendar:
      "https://images.mlssoccer.com/raw/upload/assets/min/calendar/mnufc{year}.ics",
    injuryAvailabilityReport:
      "https://www.mlssoccer.com/league-reports/player-availability-report/",
    schedulePage: "https://www.mnufc.com/schedule/",
  },
} as const satisfies TeamProviders;

export function loonsCalendarYears(checked: string) {
  const currentYear = new Date(checked).getFullYear();
  return [currentYear, currentYear + 1];
}

export function loonsCalendarUrls(checked: string, scheduleHtml: string) {
  const legacy = loonsCalendarYears(checked).map((year) =>
    loonsProviders.urls.officialCalendar.replace("{year}", String(year)),
  );
  const published = scheduleHtml
    .replace(/&amp;/g, "&")
    .match(
      /https:\/\/content\.mnufc\.tech\/calendars\/[A-Za-z0-9._/-]+\.ics/g,
    );
  return [...new Set([...legacy, ...(published || [])])];
}
