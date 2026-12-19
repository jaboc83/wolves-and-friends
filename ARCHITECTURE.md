# Architecture overview

Wolves & Friends is a sports dashboard that brings public news, schedules, scores, odds, official videos, standings, and rosters into one page. It consists of a browser interface and a small server-side feed aggregator. There is no application database or user-account system.

This guide includes the GitHub Pages hosting model introduced December 19, 2026. The original runtime/Worker details below describe the October 28, 2026 architecture retained for local development and the legacy host; they are not a description of live API behavior on Pages. Start with the big picture, then use the file links to explore a feature.

## Primary hosting: GitHub Pages

```mermaid
flowchart TD
    Sources["Public sports and news sources"] --> Actions["GitHub Actions: build and generate snapshots"]
    Actions --> Static["GitHub Pages: static assets and JSON"]
    Static --> Page["React dashboard in the browser"]
    Local["Device-only localStorage"] <--> Page
```

The Pages build reuses feed adapters and selected API route logic at build time (`scripts/pages-snapshot.mjs`), publishes generated data and the static Vite app (`vite.pages.config.ts`, `static-site/`), and serves same-origin snapshots. The browser has no live backend or direct provider calls; filters and preferences stay on the device. Sports data is refreshed by scheduled builds, and Reload snapshot reads published data rather than querying providers. Live scores and in-site odds are not available on Pages. See [DEPLOYMENT.md](DEPLOYMENT.md) for triggers and freshness details.

## 1. The big picture (legacy Worker runtime)

```mermaid
flowchart TD
    Sources["Public sports and news sources"] --> Server["Server: fetch, parse, combine and cache"]
    Server --> API["Same-origin API routes"]
    Seeds["Bundled tournament snapshot"] --> Server
    API --> Page["React dashboard in the browser"]
    Local["Device-only localStorage"] <--> Page
    Page --> Links["Publisher pages opened by the reader"]
```

The browser asks **our own server** for public feeds. Team tabs request `/api/news?team=<team>` to receive news for that public team; All Teams uses `/api/news` to receive all tracked teams. The selected team ID is sent only to filter the first-party news request; read/saved state and browser identifiers are not sent. The server contacts ESPN, publishers, club websites, and YouTube without forwarding visitor headers or filter values.

Headlines link to publishers rather than reproducing full articles. Deliberately opening a link takes the reader to that external site.

## 2. The main parts of the repository

| Part               | Responsibility                                                                            | Start here                                                                               |
| ------------------ | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Page composition   | Holds page selection and assembles dashboard sections                                     | [app/page.tsx](app/page.tsx)                                                             |
| Feed lifecycle     | Requests feeds, manages feed responses and refreshes, and loads roster stats              | [hooks/use-dashboard-feeds.ts](hooks/use-dashboard-feeds.ts)                             |
| Shared page shell  | Imports styles and defines metadata and the mobile viewport                               | [app/layout.tsx](app/layout.tsx)                                                         |
| Presentation       | Responsive layout, colors, badges, spacing, and team themes                               | [app/globals.css](app/globals.css), [lib/teams/team-themes.ts](lib/teams/team-themes.ts) |
| Team configuration | One folder per team: identity, links, IDs, feed URLs, and team-specific behavior          | [lib/teams/](lib/teams/) (see [Team folders](#team-folders))                             |
| Dashboard logic    | Team/read/search selection, cached-data validation, and retired-team filtering            | [lib/dashboard/](lib/dashboard/)                                                         |
| Browser utilities  | Device storage, same-origin feed requests, score preferences, news windows, and scrolling | [lib/browser/](lib/browser/)                                                             |
| Feed endpoints     | Return public data to the page                                                            | [app/api](app/api)                                                                       |
| Feed adapters      | Convert each provider's JSON, RSS, HTML, or calendar into shared objects                  | [lib/feeds/](lib/feeds/) and its provider modules                                        |
| Reusable sections  | Game cards, calendar, standings/rosters, and logo groups                                  | [components](components)                                                                 |
| Images             | Local header and team logos                                                               | [public/logos](public/logos)                                                             |
| Hosting            | Build for Pages; legacy Worker build remains for local/runtime use                        | [vite.pages.config.ts](vite.pages.config.ts), [vite.config.ts](vite.config.ts), [build/sites-worker.ts](build/sites-worker.ts) |

The app uses **React and TypeScript**, with **Vinext/Vite** providing the Next-style page and API route structure. The legacy runtime request handler runs as a **Cloudflare Worker** through Sites; GitHub Pages instead builds a static Vite application using `vite.pages.config.ts`. Page composition lives in `app/page.tsx`; feed request lifecycle and related state live in `hooks/use-dashboard-feeds.ts`, while separate components handle reusable sections.

### Team folders

Each team has a folder, `lib/teams/<id>/`, so its external URLs, IDs, and special cases live in one place:

| File           | Runs in            | Contains                                                                                                                                   |
| -------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `profile.ts`   | Browser and server | Name, colors, theme, logos, ESPN slug/ID, matching pattern, links readers open, sport vocabulary, standings rules, badges, and panel links |
| `providers.ts` | Server only        | Feed and author URLs, YouTube channel, ESPN team ID, extra competitions, fixed seasons, power-ranking source, scrape URLs     |
| `server.ts`    | Server only        | Optional team-specific behavior: extra provider tasks, ESPN schedule extensions, fallbacks, and non-ESPN standings/roster loaders          |

[lib/teams/teams.ts](lib/teams/teams.ts) lists the profiles in tab order; [lib/teams/providers.ts](lib/teams/providers.ts) and [lib/teams/server.ts](lib/teams/server.ts) collect the server-only files. Never import `providers.ts` or `server.ts` from browser code: fetch URLs must stay on the server. `providers.ts` files hold plain data only, because `scripts/check-news-feeds.mjs` loads them outside the app build. League-wide data, such as opponent names and logo IDs, stays in the feed and team-info modules.

## 3. What happens when someone opens the legacy Worker page

1. The page renders its layout immediately; feed sections fill in as data arrives.
2. On the device, it restores cached public content and local preferences. A first visit selects Wolves; later visits restore the last valid team.
3. It requests same-origin API routes for separate feed sections. Team tabs include the selected public team ID to filter `/api/news`; All Teams uses the unfiltered endpoint. Read/saved state and browser identifiers are not included.
4. React updates each section as responses arrive. A separate score feed can update game status without waiting for the larger news refresh.
5. While the page stays open, timers request updates. The Refresh button also requests fresh endpoint responses, subject to each server cache.

| Endpoint                | Data                                        | Browser request timing                                | Server memory cache                                                   | HTTP cache header (`s-maxage`) |
| ----------------------- | ------------------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------ |
| `/api/news?team=<team>` | News and author feeds for the selected team | On load, team selection, Refresh, and every 5 minutes | 60 minutes per Worker/team                                            | 3600                           |
| `/api/news`             | News and author feeds for all tracked teams | On All Teams, Refresh, and every 5 minutes            | 60 minutes per Worker                                                 | 3600                           |
| `/api/schedules`        | Schedules and source health                 | On load, Refresh, and every 5 minutes                 | 6 hours; 10 minutes while a game past its start window is not final   | 21600                          |
| `/api/odds`             | Odds enrichment for eligible games          | After schedules load and on Refresh                   | 10 minutes                                                            | 600                            |
| `/api/scores`           | Today's ESPN scoreboard data                | On load, Refresh, and every minute                    | 30 seconds                                                            | 30                             |
| `/api/videos`           | Official YouTube videos and highlights     | On load, Refresh, and every minute                    | 1 minute; Refresh can request a forced update                         | 60                             |
| `/api/march-madness`    | Tournament bracket and games                | On load and every minute                              | 1 minute, falling back to the bundled snapshot                        | 60                             |
| `/api/team-info`        | Standings, power rankings, and season metadata | On load and with the main refresh                  | 60 minutes (standings and power rankings); rosters held 12 hours      | 3600                           |
| `/api/roster-stats`     | Player statistics in fixed batches          | When roster statistics are requested                  | 10 minutes for available stats; 2 minutes for misses                  | Batch 300 / manifest 60        |
| `/api/roster-salaries`  | Public salary figures for one team          | After roster stats settle and the browser is idle     | 24 hours (stale value served if refresh fails)                        | 86400                          |

Rosters are the slowest-changing data and are cached inside `lib/team-info` for 12 hours per team, so a standings or power-ranking refresh does not re-request every roster. Schedules are the next slowest: the cached schedule is served for 6 hours, but if a game started more than 4 hours ago and is not final (`state` other than `post`), the cache is rechecked at most every 10 minutes so live, delayed, or postponed games still update.

The `s-maxage` values are the shared-cache lifetimes sent with successful responses (`Cache-Control: public, max-age=0, s-maxage=<seconds>`). Error responses stay `no-store`. Whether a shared cache in front of the Worker honors these headers is not verified. `max-age=0` keeps browsers revalidating, so the in-process TTLs above still control freshness.

The API also has support routes for validated team images. `/api/hub` remains an aggregate feed route; the dashboard currently requests news, schedules, and odds separately.

These feed and team-info caches are **request-driven, in-memory caches**. They can disappear when a Worker instance is restarted, and different instances need not share them. There is no background scheduler continuously refreshing the site while nobody is viewing it. The server cache lifetime also does not guarantee a provider has published newer information. Scores, videos, and tournament data stay short-lived because they change quickly during events; headlines and power rankings are medium-term; schedules and rosters are long-term because they rarely change during a season. Source sites are therefore hit at most once per TTL per Worker, regardless of how many devices are viewing the site.

Each team-info refresh shares a four-request queue across standings, rosters, power rankings, and postseason feeds. Slots remain occupied until response bodies are consumed, and network timeouts start only after a queued request begins. This avoids overwhelming the local Workers runtime with all teams' provider requests at once.

Postseason brackets fetch calendar months within the final 120 days of the provider's season window, through the next month or season end. This retains earlier rounds during the existing 14-day post-season grace period, even when ESPN relabels a completed postseason as regular season. Only confirmed postseason games for that season are displayed.

Postseason layout groups parallel MLB league rounds and NBA/NHL/NFL conference rounds into the same stage column, with league/conference labels on the matchups. Earlier cards are ordered by their actual next-round participants, and arrow connectors follow shared team IDs rather than assuming adjacent boxes feed each other. Later rounds are vertically spaced to make progression easier to trace. Unconfirmed paths are not invented, including for byes and reseeding.

Completed postseason winners use the same subtle page-theme fill, outline accent, and text color as clinched-playoff indicators in light and dark modes, with bold text and screen-reader winner status without a visible "Winner" label. Series require provider-confirmed completion and a higher series-win total; single-game matchups require a completed game and the provider's winner flag. Matchup cards are clickable as a whole, without redundant series-result summaries, link arrows, or "Series wins" captions. Cards without a series summary retain their game status. Unfinished series are never marked won merely because a game has ended. Hiding scores also hides winner status and highlights.

## 4. How provider data becomes page content

The shared types are defined in [lib/feeds/feed-types.ts](lib/feeds/feed-types.ts):

- **Story:** headline/post text, URL, publication date, source, associated team IDs, and optional avatar or original-language title.
- **Game:** ID, team, opponent information, date, competition, status, scores, venue, broadcast information, and optional odds.
- **Health:** whether a source request succeeded and when it was checked.
- **AuthorFeed:** candidate articles for a particular writer, including any byline-verification evidence.

A story can belong to several teams. A game belongs to one tracked team. ESPN games normally use an ID such as `wolves-<ESPN event ID>`; official club fixtures can have a different ID format. Matching across providers sometimes therefore requires the team and kickoff time as well as the ID.

Game-card team links use ESPN's canonical `/team/_/name/<abbreviation>/<name>` URLs, not numeric-ID landing pages, so ESPN's team navigation keeps working. Competitors retain their numeric IDs for internal score matching. Official soccer and PWHL team links still take precedence; teams without a name-based ESPN link use the existing Wikipedia destination.

| Module                                                                                                                               | What it does                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [feeds/index.ts](lib/feeds/index.ts)                                                                                                 | Coordinates news and schedule requests, parses RSS/ESPN data, removes duplicates, retains selected cached data on source failures, and adds odds. Wolves schedules explicitly include season phases so the calendar is not limited to preseason. |
| [feed-parsers.ts](lib/feeds/feed-parsers.ts), [feed-types.ts](lib/feeds/feed-types.ts)                                               | Shared normalized contracts and pure parsers for provider responses.                                                                                                                                                                             |
| [provider-tasks.ts](lib/feeds/provider-tasks.ts), [scoreboard.ts](lib/feeds/scoreboard.ts)                                           | Bounded provider execution and independently cached scoreboards.                                                                                                                                                                                 |
| [official-schedules.ts](lib/feeds/official-schedules.ts)                                                                             | Reads MNUFC's official calendar, then merges compatible fixtures with ESPN schedules.                                                                                                                                      |
| [club-news.ts](lib/feeds/club-news.ts)                                                                                               | Extracts official Minnesota Frost news.                                                                                                                                                                                                          |
| [bylines.ts](lib/feeds/bylines.ts)                                                                                                   | Checks publisher author-page links and article author metadata live; successful checks are cached in Worker memory for one hour. A name-search result alone is not considered a verified byline.                                                 |
| [author-stories.ts](lib/feeds/author-stories.ts)                                                                                     | Converts author-feed items into ordinary team headlines.                                                                                                                                                                                         |
| [odds.ts](lib/feeds/odds.ts)                                                                                                         | Selects the competition feed and matches fixtures, including official club fixtures with different IDs. Produces plain-English favorites and expandable market details.                                                                        |
| [youtube.ts](lib/feeds/youtube.ts), [dgpt.ts](lib/feeds/dgpt.ts)                                                                     | Parses public YouTube and DGPT schedule feeds.                                                                                                                                                                                                   |
| [feeds/youtube.ts](lib/feeds/youtube.ts)                                       | Fetch official team and tournament videos on the server.                                                                    |
| [connectors/](lib/connectors/)                                                                                                       | Defines request-scoped connector contracts, errors, host context, and the connector facade.                                                                                                                                                      |
| [team-info/index.ts](lib/team-info/index.ts)                                                                                         | Parses ESPN tables/rosters and DGPT standings from StatMando. Sorts ranks and adds supported qualification lines; NHL tables separate division places from wild cards.                                                                           |
| [team-info/player-stats.ts](lib/team-info/player-stats.ts), [team-info/roster-stats-loader.ts](lib/team-info/roster-stats-loader.ts) | Parses public player statistics and loads them in bounded roster batches.                                                                                                                                                                        |
| [event-seed.ts](lib/games/event-seed.ts)                                                                                             | Supplies explicitly entered, verified DGPT event dates. This is not a complete live disc-golf schedule service.                                                                                                                                  |
| [dashboard/content-policy.ts](lib/dashboard/content-policy.ts), [browser/news-window.ts](lib/browser/news-window.ts)                 | Remove retired team IDs from cached content and apply the headline age windows.                                                                                                                                                                  |

Odds lookups are currently limited to eligible games within the next seven days and a bounded set of league/date requests. An unavailable market remains unlabeled. Competition-aware odds do not imply that every cup competition also has complete live-score coverage.

## 5. How the interface is assembled

[app/page.tsx](app/page.tsx) holds page selection, search text, read/saved state, and result-visibility controls. [use-dashboard-feeds](hooks/use-dashboard-feeds.ts) owns feed responses and refresh behavior. The page's main sections are:

- **Today's Games:** placed in the right rail on desktop and first in the mobile single-column content flow when games exist.
- **Latest videos:** official team and tournament video links, with game-related media attached to game cards.
- **Latest videos:** a horizontal carousel with arrow controls and native swipe scrolling. Its scrollbar is hidden without disabling scrolling.
- **Headlines:** All Teams defaults to today's articles in the selected time zone, capped at two per team. Individual teams show the five latest stories from the last 24 hours. View more reveals the remaining loaded articles 10 at a time. Search matches headlines, authors, and publications across all loaded stories within the current team selection, including read stories and those behind View more; clearing the search restores the normal read and pagination filters. Hidden teams remain excluded. Search does not query an unlimited archive.
- **Team insights and calendar:** expandable standings, rosters with player-profile links, and a month calendar containing the available past and upcoming fixtures.
- **Communities/source links:** direct reference links to relevant communities and publishers.
- **Coming up/recent results:** compact cards with expandable details. All Teams shows the next future event per team; selected-team views show more.

Team-data action buttons immediately below an expander header have 12px of vertical separation, consistently across standings and roster panels.

[GameCard](components/games/game-card.tsx) owns its expanded state. Results start hidden. Opening a completed-game card reveals its result; unchecking Hide Results exposes W/L/D and scores on minimized cards too. Game-type badges come from [game-badges.ts](lib/games/game-badges.ts) and [GameBadges](components/games/game-badges.tsx).

[MatchCalendar](components/games/match-calendar.tsx) owns the displayed month and selected day. Past dates are muted but remain clickable. Calendar entries themselves do not expose scores. Display dates and the definition of today use **America/Chicago**; source-time conversion can use the provider's timezone. Date-only events avoid inventing a start time.

Standings panels omit conferences or baseball leagues the selected team is not in and provide a button to the full standings page. The Vikings, Wild, and Twins pages include division tables with division-order ranks and symbols for current division playoff positions and wild cards (lowercase `w`). Team names retain their normal color. Clinched teams have a softly tinted, circular, page-theme-colored badge with a subtle outline around their existing position marker; provisional markers remain unfilled. The clinched circle and its dot or wild-card symbol are drawn together in one SVG with a shared center, avoiding font baselines and separately rounded layout boxes at different zoom levels. Light mode uses primary-colored symbols on a light theme tint, and dark mode uses lighter theme ink on a dark tint. The legend uses the same badge, and marker labels/tooltips include the clinch status. Home advantage is not separately indicated; those teams retain the playoff-clinched badge and their division or wild-card symbol where applicable. Clinches come only from the provider. MLB marks three division winners and three wild cards per league. Position symbols use the conference or league table's regular-season metadata, since ESPN may omit the season type at the response root. Other sports retain their table-scoped qualification notes and cut lines.

The Lynx page requests ESPN's league-wide WNBA table (`level=1`). WNBA qualification is league-wide, not per conference; the qualification note explains the top-eight format without a playoff cutoff line.

The Wolves and Lynx standings use a single theme-colored dot badge for clinched playoff berths, including provider-confirmed NBA conference clinchers and the WNBA best-record clincher, without playoff or Play-In cutoff lines. Regular-season NBA conference standings also show a plain dot for current ranks 1–6 and a lowercase `p` for Play-In ranks 7–10; these provisional positions never imply a clinch. ESPN's NBA `pb` clincher uses a circled, vector-drawn lowercase `p` with a rounded bowl and visible descender to match the provisional marker. Its shape and surrounding circle share the same SVG, distinct from a clinched playoff berth. A provider-confirmed playoff berth takes precedence over a Play-In berth. Provisional position markers are recalculated for cached NBA tables and omitted for invalid ranks, division tables, and preseason or postseason tables. Both pages retain their qualification notes, and unclinched Lynx teams do not receive a marker.

## 6. Where information is stored

| Storage              | Contents                                                                   | Lifetime / purpose                                           |
| -------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------ |
| React state          | Current filters, expanded cards, visibility settings, and loaded responses | Current page session                                         |
| Browser localStorage | `wf-team`, `wf-read`, `wf-hidden-teams`, `wf-saved`, and `wf-archive`                         | Device-only preferences and saved article snapshots          |
| Browser localStorage | `wf-cache` and `wf-video-cache`                                           | Device-only caches of public feed content and video links |
| Server module memory | Public feed responses, verification results, and avatar caches             | Temporary, shared public-data work within a Worker instance  |
| Bundled JSON         | [march-madness-initial.json](data/snapshots/march-madness-initial.json)    | Public-data fallback for the tournament bracket              |

Clearing browser storage removes local read/saved history and choices. Those preferences do not sync between devices. Dashboard feeds and team info start empty until live responses arrive, unless device-local feed caches are available. The tournament snapshot is a fallback, not a continuously updated file. Source-check timestamps and unavailable-feed notices help distinguish cached information from a successful refresh.

The repository contains starter authentication, connector, and UI scaffolding. Its presence does not mean the dashboard uses a login flow or every included component. The hosting manifest currently has no D1 database or R2 bucket binding.

## 7. Privacy boundary

[AGENTS.md](AGENTS.md) contains requirements for every future change:

- No analytics, advertising trackers, accounts, fingerprinting, or application logging of user/browser identifiers.
- The current app keeps read/saved preferences and team choices on the device. Team news requests include only the selected public team ID as a filter; read/saved state and browser identifiers are not sent. Other first-party requests may include non-identifying sports filters when useful, but must not persist or log them remotely or include personal information or person/device identifiers. Requests are same-origin, omit credentials, and use no referrer.
- Public third-party feeds and avatar images are fetched server-side without forwarding visitor headers or sports preferences/filter values.
- Logos are local. There are no third-party embeds or background browser connections to video providers.
- External links suppress referrers. A deliberate visit to another website is then subject to that website's behavior.

[build/sites-worker.ts](build/sites-worker.ts) adds a no-referrer policy and a Content Security Policy restricting browser connections to the site's own origin, images to local/inline sources, and disallowing frames and form submissions. Ordinary hosting network processing is outside application control; these rules are not a promise of zero host metadata.

## 8. GitHub, your local editor, and the live site

```mermaid
flowchart TD
    Editor["VS Code or Codex: edit and review"] --> PR["GitHub pull request: Validate workflow"]
    PR --> Main["Merge into main"]
    Schedule["Scheduled or manual refresh"] --> Build["Pages workflow: validate, build and generate snapshots"]
    Main --> Build
    Build --> Live["Publish to GitHub Pages"]
```

The public [GitHub repository](https://github.com/jaboc83/wolves-and-friends) is the shared source and GitHub Pages is the primary deployment target. Every push to `main` (including documentation-only commits) triggers publication, as do scheduled and manual runs. Check the Validate workflow before merging and the Pages workflow and deployed URL afterward.

The owner is migrating the custom domain to Pages and awaiting GitHub DNS verification. The separate legacy Sites repository is not updated automatically; synchronize and publish there only if explicitly requested by the owner. See [DEPLOYMENT.md](DEPLOYMENT.md) for normal deployment and recovery.

See [README.md](README.md) for local setup commands. A clean clone defaults to the portable execution profile; checkout-local runtime configuration is intentionally excluded from GitHub.

## 9. Where to make common changes

| Desired change                                  | Likely files                                                                                    |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Team order                                      | `lib/teams/teams.ts`                                                                            |
| A team's links, IDs, colors, or matching        | `lib/teams/<id>/profile.ts` (browser-visible) or `lib/teams/<id>/providers.ts` (server-only)    |
| A team's special feed or standings behavior     | `lib/teams/<id>/server.ts`                                                                      |
| Colors, mobile spacing, or layout               | `app/globals.css`, `lib/teams/<id>/profile.ts` (`theme`), sometimes `app/page.tsx`              |
| Headline age/read/saved behavior                | `app/page.tsx`, `lib/browser/news-window.ts`                                                    |
| New news or schedule provider                   | A parser in `lib/feeds/`; a team's feed URL in its `providers.ts`, or a task in its `server.ts` |
| Game and event rules                            | `lib/games/` for event dates, calendar exports, badges, links, and postseason logic             |
| Game-card details or score hiding               | `components/games/game-card.tsx`                                                                |
| Competition badges                              | `lib/games/game-badges.ts`, `components/games/game-badges.tsx`                                  |
| Missing odds                                    | `lib/feeds/odds.ts`; check competition, provider availability, and fixture matching             |
| Calendar behavior                               | `components/games/match-calendar.tsx`; check schedule coverage upstream too                     |
| Missing official videos                 | `app/api/videos/route.ts`, `lib/feeds/youtube.ts`, browser cache handling in `hooks/use-dashboard-feeds.ts`    |
| Standings, qualification lines, or player links | `lib/team-info/`, `components/teams/team-insights.tsx`                                          |

External feeds and HTML layouts can change or become unavailable. Inspect the provider response and source-health information before treating missing content as a layout problem. Preserve accurate unavailable states instead of inventing scores, schedules, authors, rosters, or odds.
