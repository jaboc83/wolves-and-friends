// Maps known team names to static home locations; never reads visitor location.
import { teams, type TeamId } from "./teams";
import { pwhlTeamLocation } from "./pwhl-team-url";
const groups: [string, string, string][] = [
  ["basketball", "Hawks", "Atlanta"],
  ["basketball", "Celtics", "Boston"],
  ["basketball", "Nets", "Brooklyn"],
  ["basketball", "Hornets", "Charlotte"],
  ["basketball", "Bulls", "Chicago"],
  ["basketball", "Cavaliers", "Cleveland"],
  ["basketball", "Mavericks", "Dallas"],
  ["basketball", "Nuggets", "Denver"],
  ["basketball", "Pistons", "Detroit"],
  ["basketball", "Warriors", "Golden State"],
  ["basketball", "Rockets", "Houston"],
  ["basketball", "Pacers", "Indiana"],
  ["basketball", "Clippers|Lakers", "Los Angeles"],
  ["basketball", "Grizzlies", "Memphis"],
  ["basketball", "Heat", "Miami"],
  ["basketball", "Bucks", "Milwaukee"],
  ["basketball", "Timberwolves|Lynx", "Minnesota"],
  ["basketball", "Pelicans", "New Orleans"],
  ["basketball", "Knicks|Liberty", "New York"],
  ["basketball", "Thunder", "Oklahoma City"],
  ["basketball", "Magic", "Orlando"],
  ["basketball", "76ers", "Philadelphia"],
  ["basketball", "Suns|Mercury", "Phoenix"],
  ["basketball", "Trail Blazers", "Portland"],
  ["basketball", "Kings", "Sacramento"],
  ["basketball", "Spurs", "San Antonio"],
  ["basketball", "Raptors", "Toronto"],
  ["basketball", "Jazz", "Utah"],
  ["basketball", "Wizards|Mystics", "Washington"],
  ["hockey", "Bruins", "Boston"],
  ["hockey", "Sabres", "Buffalo"],
  ["hockey", "Red Wings", "Detroit"],
  ["hockey", "Panthers", "Florida"],
  ["hockey", "Canadiens", "Montréal"],
  ["hockey", "Senators", "Ottawa"],
  ["hockey", "Lightning", "Tampa Bay"],
  ["hockey", "Maple Leafs", "Toronto"],
  ["hockey", "Hurricanes", "Carolina"],
  ["hockey", "Blue Jackets", "Columbus"],
  ["hockey", "Devils", "New Jersey"],
  ["hockey", "Islanders|Rangers", "New York"],
  ["hockey", "Flyers", "Philadelphia"],
  ["hockey", "Penguins", "Pittsburgh"],
  ["hockey", "Capitals", "Washington"],
  ["hockey", "Blackhawks", "Chicago"],
  ["hockey", "Avalanche", "Colorado"],
  ["hockey", "Stars", "Dallas"],
  ["hockey", "Wild|Frost", "Minnesota"],
  ["hockey", "Predators", "Nashville"],
  ["hockey", "Blues", "St. Louis"],
  ["hockey", "Mammoth", "Utah"],
  ["hockey", "Jets", "Winnipeg"],
  ["hockey", "Ducks", "Anaheim"],
  ["hockey", "Flames", "Calgary"],
  ["hockey", "Oilers", "Edmonton"],
  ["hockey", "Kings", "Los Angeles"],
  ["hockey", "Sharks", "San Jose"],
  ["hockey", "Kraken", "Seattle"],
  ["hockey", "Canucks", "Vancouver"],
  ["hockey", "Golden Knights", "Vegas"],
];
const key = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
const compactLocations: Record<string, string> = {
  atlanta: "ATL",
  athens: "ATH",
  anaheim: "ANA",
  barcelona: "BAR",
  belgrade: "BEL",
  birmingham: "BIR",
  bologna: "BOL",
  boston: "BOS",
  bournemouth: "BOU",
  "brighton and hove": "BRI",
  brooklyn: "BKN",
  buffalo: "BUF",
  calgary: "CGY",
  carolina: "CAR",
  charlotte: "CHA",
  chicago: "CHI",
  cleveland: "CLE",
  colorado: "COL",
  columbus: "CBJ",
  dallas: "DAL",
  denver: "DEN",
  detroit: "DET",
  edmonton: "EDM",
  florida: "FLA",
  "golden state": "GS",
  houston: "HOU",
  hamilton: "HAM",
  indiana: "IND",
  istanbul: "IST",
  kaunas: "KAU",
  klaipeda: "KLA",
  leeds: "LEE",
  liverpool: "LIV",
  london: "LON",
  "los angeles": "LA",
  "las vegas": "VGS",
  lyon: "LYO",
  madrid: "MAD",
  manchester: "MAN",
  memphis: "MEM",
  miami: "MIA",
  milwaukee: "MIL",
  minnesota: "MN",
  monaco: "MON",
  montreal: "MTL",
  munich: "MUN",
  nashville: "NSH",
  "new jersey": "NJ",
  "new orleans": "NO",
  "new york": "NY",
  "newcastle upon tyne": "NCL",
  nottingham: "NOT",
  "oklahoma city": "OKC",
  orlando: "ORL",
  ottawa: "OTT",
  paris: "PAR",
  panevezys: "PAN",
  philadelphia: "PHI",
  phoenix: "PHX",
  piraeus: "PIR",
  pittsburgh: "PIT",
  portland: "POR",
  sacramento: "SAC",
  "san antonio": "SA",
  "san jose": "SJS",
  sinsheim: "SIN",
  seattle: "SEA",
  "st. louis": "STL",
  "tampa bay": "TB",
  toronto: "TOR",
  utah: "UTA",
  "united states": "USA",
  "vitoria-gasteiz": "VIT",
  vancouver: "VAN",
  vegas: "VGK",
  vilnius: "VNO",
  villeurbanne: "VIL",
  washington: "WAS",
  winnipeg: "WPG",
  wolverhampton: "WOL",
};
export function compactTeamLocation(location: string): string {
  const city = key(location.split(",")[0] ?? "");
  return compactLocations[city] ?? location;
}
export function teamLocation(
  teamId: TeamId,
  name: string,
  _league: string,
  isOwn = false,
): string {
  if (teamId === "disc") return "";
  if (isOwn)
    return teams.find((t) => t.id === teamId)?.homeLocation || "";
  if (teamId === "frost") {
    const location = pwhlTeamLocation(name);
    if (location) return location;
  }
  const normalized = key(name);
  const category = ["wolves", "lynx"].includes(teamId)
    ? "basketball"
    : ["wild", "frost"].includes(teamId)
      ? "hockey"
      : "";
  const franchise = groups.find(
    ([sport, aliases]) =>
      sport === category &&
      aliases
        .split("|")
        .some(
          (alias) =>
            normalized === key(alias) || normalized.endsWith(" " + key(alias)),
        ),
  );
  return franchise?.[2] || "";
}
