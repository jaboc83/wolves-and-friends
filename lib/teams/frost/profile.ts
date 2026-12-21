// Minnesota Frost (PWHL): client-safe identity and links.
import type { TeamProfile } from "../team-types";

export const frostProfile = {
  id: "frost",
  name: "Minnesota Frost",
  short: "Frost",
  sport: "PWHL",
  color: "#ae93dc",
  theme: { primary: "#4d287b", accent: "#bca1dd", soft: "#f3eff9" },
  logo: "/logos/frost.png",
  pattern: "minnesota frost",
  league: "",
  espn: "",
  sources: [
    ["PWHL news", "https://www.thepwhl.com/en/news"],
    [
      "Official Frost news",
      "https://www.thepwhl.com/en/teams/minnesota-frost/news",
    ],
  ],
  communities: [
    {
      name: "r/MinnesotaFrost",
      url: "https://www.reddit.com/r/MinnesotaFrost/hot/?t=week",
    },
  ],
  injuryReportUrl: "",
  wikipediaPage: "Minnesota Frost",
  homeLocation: "Minnesota",
  sportKind: "hockey",
  scoreboardUrl: "https://www.thepwhl.com/en/teams/minnesota-frost",
  leagueScoresUrl: "https://www.thepwhl.com/en/scores",
  leagueScoresLabel: "View all PWHL scores ↗",
  standingsPage: "https://www.thepwhl.com/en/stats/standings",
  rosterPage: "https://www.thepwhl.com/en/stats/roster/2/10?league=1",
  rosterNote:
    "Official active regular-season roster; players on leave may not appear in the live stats feed.",
} as const satisfies TeamProfile;
