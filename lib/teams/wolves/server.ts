// Minnesota Timberwolves: server-only feed behavior.
import type { TeamServerHooks } from "../server-types";
import type { Game, Health } from "../../feeds/feed-types";
import { parseNbaTeamNews } from "../../feeds/feed-parsers";
import { nbaBoxScoreUrl } from "../../feeds/nba-box-scores";
import { wolvesProviders } from "./providers";

// NBA.com box score links replace ESPN's for matched games; ESPN links remain if NBA is unavailable.
async function linkNbaBoxScores(
  games: Game[],
  get: (url: string) => Promise<Response>,
  health: Health[],
  checked: string,
) {
  try {
    const schedule = await (
      await get(wolvesProviders.urls.nbaSchedule)
    ).json();
    for (const g of games)
      if (g.team === "wolves")
        g.boxUrl = nbaBoxScoreUrl(schedule, g) || g.boxUrl;
  } catch {
    health.push({
      name: "NBA.com box scores · Wolves",
      teams: ["wolves"],
      checked,
      status: "unavailable",
      count: 0,
    });
  }
}

export const wolvesServer: TeamServerHooks = {
  team: "wolves",
  feedTasks: [
    {
      name: "Official Timberwolves news",
      section: "news",
      run: async ({ get }) => {
        const stories = parseNbaTeamNews(
          await (await get(wolvesProviders.urls.officialNews)).text(),
        );
        if (!stories.length) throw new Error("No NBA team stories");
        return { stories, count: stories.length };
      },
    },
  ],
  // ESPN's default schedule omits some phases; fetch preseason through playoffs.
  extendEspnSchedule: async ({
    json,
    games,
    get,
    health,
    baseline,
    checked,
    schedule,
  }) => {
    const season =
      json && typeof json === "object" && "season" in json
        ? json.season
        : undefined;
    const responseYear =
      season && typeof season === "object" && "year" in season
        ? season.year
        : undefined;
    const year =
      ((typeof responseYear === "number" || typeof responseYear === "string") &&
        responseYear) ||
      new Date().getFullYear() + (new Date().getMonth() >= 8 ? 1 : 0);
    const phases = await Promise.allSettled(
      [1, 2, 3].map((phase) =>
        schedule("?season=" + year + "&seasontype=" + phase),
      ),
    );
    for (const phase of phases)
      if (phase.status === "fulfilled") games.push(...phase.value);
    await linkNbaBoxScores(games, get, health, checked);
    if (phases.some((p) => p.status === "rejected")) {
      health.push({
        name: "ESPN full-season schedule · Wolves",
        teams: ["wolves"],
        checked,
        status: "unavailable",
        count: 0,
      });
      games.push(
        ...baseline.games.filter(
          (g) =>
            g.team === "wolves" &&
            Date.parse(g.date) > Date.now() - 86400000 &&
            !games.some((p) => p.id === g.id),
        ),
      );
    }
  },
  fallbacks: {
    "Bluesky · Wolves starter pack": {
      stories: (s) => s.kind === "social" && s.teams.includes("wolves"),
    },
  },
};
