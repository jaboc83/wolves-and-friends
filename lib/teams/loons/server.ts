// Minnesota United (Loons): server-only feed behavior.
import type { TeamServerHooks } from "../server-types";
import type { Game } from "../../feeds/feed-types";
import {
  mergeOfficial,
  parseLoonsCalendar,
} from "../../feeds/official-schedules.ts";
import { loonsCalendarUrls, loonsProviders } from "./providers.ts";
import { reconcileLoonsRoster } from "./roster.ts";

const officialCalendar = "Official MNUFC calendar";

export const loonsServer: TeamServerHooks = {
  team: "loons",
  feedTasks: [
    {
      name: officialCalendar,
      section: "schedules",
      official: true,
      run: async ({ get, checked }) => {
        let scheduleHtml = "";
        try {
          scheduleHtml = await (
            await get(loonsProviders.urls.schedulePage)
          ).text();
        } catch {}
        const calendars = await Promise.allSettled(
          loonsCalendarUrls(checked, scheduleHtml).map(async (url) =>
            parseLoonsCalendar(await (await get(url)).text(), checked),
          ),
        );
        const parsed = calendars.flatMap((calendar) =>
          calendar.status === "fulfilled" ? calendar.value : [],
        );
        if (calendars.every((calendar) => calendar.status === "rejected"))
          throw calendars[0].reason;
        const games: Game[] = [];
        mergeOfficial(games, parsed);
        return { games, count: parsed.length };
      },
    },
  ],
  fallbacks: {
    [officialCalendar]: {
      games: (g) => g.team === "loons" && g.sourceName === officialCalendar,
    },
  },
  loadTeamInfo: async ({ info }) => reconcileLoonsRoster(info),
};
