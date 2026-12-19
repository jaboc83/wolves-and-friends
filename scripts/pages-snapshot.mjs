import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = join(root, "dist/pages/data");
const rosterCache = join(root, ".sites-runtime/pages-roster-cache");
const now = () => new Date().toISOString();
const syntheticOrigin = "https://wolves-snapshot.invalid";
const scope = new AsyncLocalStorage();
const fetchPublic = globalThis.fetch.bind(globalThis);
const pendingStatus = "Result pending";

export function snapshotGame(game, asOf = Date.now()) {
  const clean = { ...game };
  delete clean.odds;
  if (clean.state === "post") return clean;
  const inProgress =
    !/postpon|cancel|resched|delay|suspend/i.test(clean.status) &&
    (clean.state === "in" ||
      (!clean.dateOnly && Date.parse(clean.date) < asOf));
  return {
    ...clean,
    ...(inProgress ? { status: pendingStatus } : {}),
    competitors: clean.competitors.map((entry) => ({
      ...entry,
      score: "",
      winner: false,
    })),
  };
}

export function snapshotTournament(tournament, asOf = Date.now()) {
  return {
    ...tournament,
    games: tournament.games.map((game) =>
      game.completed === true
        ? game
        : {
            ...game,
            ...(Date.parse(game.date) < asOf &&
            !/postpon|cancel|resched|delay|suspend/i.test(game.status)
              ? { status: pendingStatus }
              : {}),
            teams: game.teams.map((team) => {
              const clean = { ...team, winner: false };
              delete clean.score;
              return clean;
            }),
          },
    ),
  };
}

function snapshotTeamInfo(teams, asOf) {
  return teams.map((team) => ({
    ...team,
    ...(team.postseason && {
      postseason: {
        ...team.postseason,
        rounds: team.postseason.rounds.map((round) => ({
          ...round,
          matchups: round.matchups.map((matchup) => {
            if (/final|full.time/i.test(matchup.status)) return matchup;
            return {
              ...matchup,
              ...(Date.parse(matchup.date) < asOf &&
              !/postpon|cancel|resched|delay|suspend/i.test(matchup.status)
                ? { status: pendingStatus }
                : {}),
              teams:
                matchup.metric === "Score"
                  ? matchup.teams.map((entry) => {
                      const clean = { ...entry, winner: false };
                      delete clean.value;
                      return clean;
                    })
                  : matchup.teams,
            };
          }),
        })),
      },
    }),
  }));
}

export function verifyCore(news, schedules) {
  if (
    !news?.stories?.length ||
    !news.health?.some((source) => source.status === "ok" && source.count > 0)
  )
    throw Error(
      "No usable news sources returned headlines; keep the previous Pages deployment.",
    );
  if (
    !schedules?.games?.length ||
    !schedules.health?.some(
      (source) =>
        source.status === "ok" &&
        source.count > 0 &&
        /schedule|calendar|scores|fixture|scoreboard/i.test(source.name) &&
        !/injur|availability/i.test(source.name),
    )
  )
    throw Error(
      "No usable schedule source returned games; keep the previous Pages deployment.",
    );
}

async function writeJson(base, path, data) {
  const target = join(base, path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, JSON.stringify(data) + "\n");
}

async function availableJson(route, params) {
  const url = new URL("/api/" + route.name, syntheticOrigin);
  for (const [key, value] of Object.entries(params || {}))
    url.searchParams.set(key, String(value));
  try {
    const response = await route.GET(new Request(url));
    return response.ok ? await response.json() : undefined;
  } catch {
    return undefined;
  }
}

async function parallel(items, limit, operation) {
  const result = Array(items.length);
  let index = 0;
  await Promise.all(
    Array.from({ length: Math.min(items.length, limit) }, async () => {
      while (index < items.length) {
        const next = index++;
        result[next] = await operation(items[next], next);
      }
    }),
  );
  return result;
}

const inBudget = (ms, job) => scope.run(AbortSignal.timeout(ms), job);

async function rosterFiles(stats, salaries, ids) {
  // Actions can restore this cache with a UTC-day key. A run never waits more
  // than 90 seconds on roster enrichment; core news and games do not depend on it.
  const last = await readFile(join(rosterCache, "cache.json"), "utf8")
    .then(JSON.parse)
    .catch(() => undefined);
  if (last?.complete && last.generatedAt?.slice(0, 10) === now().slice(0, 10)) {
    await cp(join(rosterCache, "data"), output, { recursive: true });
    return last.unavailable;
  }
  return inBudget(90000, async () => {
    const generatedPath = join(output, "roster-stats");
    const manifestPromise = availableJson(stats, { manifest: 1 });
    const salaryPromise = parallel(ids, 4, async (team) => [
      team,
      await availableJson(salaries, { team }),
    ]);
    const manifest = await manifestPromise;
    let complete = false;
    if (manifest?.totalBatches > 0 && manifest.totalBatches <= 150) {
      const batches = await parallel(
        Array.from({ length: manifest.totalBatches }, (_, index) => index),
        8,
        (batch) =>
          availableJson(stats, { batch, version: manifest.manifestVersion }),
      );
      complete =
        batches.every(Boolean) &&
        batches.some((payload) =>
          payload?.players?.some((entry) => entry.stats),
        );
      if (batches.some(Boolean)) {
        await mkdir(generatedPath, { recursive: true });
        await writeJson(output, "roster-stats/manifest.json", manifest);
        for (const [batch, payload] of batches.entries()) {
          if (payload)
            await writeJson(output, `roster-stats/${batch}.json`, payload);
        }
      }
    }
    const salaryResults = await salaryPromise;
    for (const [team, payload] of salaryResults)
      if (payload)
        await writeJson(output, `roster-salaries/${team}.json`, payload);
    const unavailable = [
      ...(!complete ? ["roster-stats"] : []),
      ...(!salaryResults.some(([, payload]) => payload)
        ? ["roster-salaries"]
        : []),
    ];
    if (complete) {
      await rm(rosterCache, { recursive: true, force: true });
      const destination = join(rosterCache, "data");
      for (const folder of ["roster-stats", "roster-salaries"]) {
        await cp(join(output, folder), join(destination, folder), {
          recursive: true,
        }).catch((error) => {
          if (error.code !== "ENOENT") throw error;
        });
      }
      await writeJson(rosterCache, "cache.json", {
        complete,
        generatedAt: now(),
        unavailable,
      });
    }
    return unavailable;
  });
}

function mediaSource(value) {
  if (typeof value !== "string") return undefined;
  if (
    value.startsWith("/api/team-logo?") ||
    value.startsWith("/api/video-thumb?")
  )
    return new URL(value, syntheticOrigin);
  try {
    const target = new URL(value);
    if (
      target.protocol === "https:" &&
      target.hostname === "a.espncdn.com" &&
      !target.port &&
      !target.username &&
      !target.password &&
      target.pathname.startsWith("/i/teamlogos/")
    )
      return target;
  } catch {}
}

function signature(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    return "png";
  if (
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  )
    return "webp";
}

async function loadImage(response) {
  const maxBytes = 1_000_000;
  if (
    !response.ok ||
    !response.body ||
    Number(response.headers.get("content-length")) > maxBytes
  )
    return undefined;
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return undefined;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = Buffer.concat(chunks, size);
  const extension = signature(bytes);
  if (!extension) return undefined;
  const file =
    createHash("sha256").update(bytes).digest("hex").slice(0, 32) +
    "." +
    extension;
  await writeFile(join(output, "media", file), bytes);
  return "./data/media/" + file;
}

async function bundleMedia(payloads, logo, video) {
  const entries = [];
  function visit(node) {
    if (!node || typeof node !== "object") return;
    for (const [key, value] of Object.entries(node)) {
      if (key === "thumbnail" || key === "logo") {
        // A failed/unknown external image must not cause a browser request.
        if (
          typeof value === "string" &&
          !/^\/(?:logos|images)\/[\w.\/-]+$/.test(value)
        ) {
          const source = mediaSource(value);
          delete node[key];
          if (source) entries.push({ source, node, key });
        }
      } else if (typeof value === "object") visit(value);
    }
  }
  for (const value of payloads) visit(value);
  const unique = [
    ...new Map(entries.map(({ source }) => [source.href, source])).values(),
  ];
  await mkdir(join(output, "media"), { recursive: true });
  const files = new Map(
    await inBudget(45000, () =>
      parallel(unique.slice(0, 220), 12, async (source) => {
        if (scope.getStore()?.aborted) return [source.href, undefined];
        try {
          const request = new Request(source);
          const response =
            source.origin === syntheticOrigin
              ? await (source.pathname === "/api/team-logo" ? logo : video).GET(
                  request,
                )
              : await fetch(source, {
                  credentials: "omit",
                  referrerPolicy: "no-referrer",
                  redirect: "error",
                  signal: AbortSignal.timeout(8000),
                });
          return [source.href, await loadImage(response)];
        } catch {
          return [source.href, undefined];
        }
      }),
    ),
  );
  for (const { source, node, key } of entries) {
    const file = files.get(source.href);
    if (file) node[key] = file;
  }
  return [...files.values()].filter(Boolean).length;
}

async function main() {
  const { createServer } = await import("vite");
  const runner = await createServer({
    root,
    configFile: false,
    server: { middlewareMode: true, ws: false, watch: null },
    appType: "custom",
  });
  // Add only build-scoped deadlines to the fixed provider requests already
  // implemented by the existing routes. No browser request or headers exist.
  globalThis.fetch = (input, init) => {
    const signal = scope.getStore();
    if (!signal) return fetchPublic(input, init);
    const nested =
      init?.signal || (input instanceof Request ? input.signal : undefined);
    return fetchPublic(input, {
      ...init,
      signal: nested ? AbortSignal.any([signal, nested]) : signal,
    });
  };
  try {
    const at = Date.now();
    // Loading through Vite resolves the same TS imports and bundled JSON as
    // the app, without calling or depending on the old production hostname.
    const names = [
      "news",
      "schedules",
      "team-info",
      "videos",
      "march-madness",
      "league-news",
      "roster-stats",
      "roster-salaries",
      "team-logo",
      "video-thumb",
    ];
    const routes = Object.fromEntries(
      await Promise.all(
        names.map(async (name) => [
          name,
          {
            name,
            ...(await runner.ssrLoadModule(`/app/api/${name}/route.ts`)),
          },
        ]),
      ),
    );
    const { teams } = await runner.ssrLoadModule("/lib/teams/teams.ts");
    const run = (name) => inBudget(60000, () => availableJson(routes[name]));
    const [news, schedules, info, videos, march] = await Promise.all(
      ["news", "schedules", "team-info", "videos", "march-madness"].map(run),
    );
    verifyCore(news, schedules);
    schedules.games = schedules.games.map((game) => snapshotGame(game, at));
    const unavailable = [];
    const teamInfo = Array.isArray(info) ? snapshotTeamInfo(info, at) : [];
    if (!teamInfo.some(({ tables, depth }) => tables?.length || depth))
      unavailable.push("team-info");
    if (!videos || !(videos.posts?.length || videos.marchVideos?.length))
      unavailable.push("videos");
    if (!march || march.unavailable) unavailable.push("march-madness");

    await mkdir(output, { recursive: true });
    const leagueIds = [
      ...new Set(teams.map(({ league }) => league).filter(Boolean)),
    ];
    const leagueNews = inBudget(20000, () =>
      parallel(leagueIds, 4, async (league) => {
        const result = await availableJson(routes["league-news"], { league });
        const slug = league.replaceAll("/", "-");
        if (!result) unavailable.push(`league-news/${slug}`);
        await writeJson(
          output,
          `league-news/${slug}.json`,
          result ?? { stories: [] },
        );
      }),
    );
    const rosters = rosterFiles(
      routes["roster-stats"],
      routes["roster-salaries"],
      teams.map(({ id }) => id),
    );
    const tournament = march ? snapshotTournament(march, at) : null;
    const mediaCount = await bundleMedia(
      [videos, teamInfo, tournament],
      routes["team-logo"],
      routes["video-thumb"],
    );
    await leagueNews;
    unavailable.push(...(await rosters));
    await Promise.all([
      writeJson(output, "news.json", news),
      writeJson(output, "schedules.json", schedules),
      writeJson(output, "team-info.json", teamInfo),
      writeJson(
        output,
        "videos.json",
        videos ?? {
          posts: [],
          marchVideos: [],
          youtubeUnavailable: [],
          checked: now(),
        },
      ),
      ...(tournament
        ? [writeJson(output, "march-madness.json", tournament)]
        : []),
      writeJson(output, "meta.json", {
        checkedAt: now(),
        unavailable: unavailable.sort(),
      }),
    ]);
    console.log(
      `Pages snapshot: ${news.stories.length} headlines, ${schedules.games.length} games, ${mediaCount} images.`,
      unavailable.length ? `Unavailable: ${unavailable.join(", ")}` : "",
    );
  } finally {
    globalThis.fetch = fetchPublic;
    await runner.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main();
