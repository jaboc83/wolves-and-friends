import {
  plainText,
  salaryPlayerNameKey,
  type SalarySwishRoster,
} from "./salaryswish.ts";

export function parseMlspaRoster(
  html: string,
  seasonYear: number,
): SalarySwishRoster {
  const season = String(seasonYear);
  const tables = html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table>/gi);
  const salaries = new Map<string, number>();
  const ambiguous = new Set<string>();

  for (const [table] of tables) {
    const caption = plainText(
      (
        table.match(/<caption\b[^>]*>([\s\S]*?)<\/caption>/i)?.[1] || ""
      ).replace(/<!--[\s\S]*?-->/g, ""),
    );
    const title = `${season} MLS Player Salaries`;
    if (caption !== title && !caption.startsWith(`${title},`)) continue;

    const rows = [...table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)];
    const headers = [
      ...(rows[0]?.[1] || "").matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gi),
    ].map(([, cell]) => plainText(cell).toLowerCase());
    const first = headers.indexOf("first name");
    const last = headers.indexOf("last name");
    const club = headers.indexOf("club");
    const base = headers.indexOf("base salary");
    if ([first, last, club, base].some((index) => index < 0)) continue;

    for (const [, row] of rows.slice(1)) {
      const cells = [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(
        ([, cell]) => plainText(cell),
      );
      if (
        cells.length !== headers.length ||
        cells[club] !== "Minnesota United" ||
        !cells[first] ||
        !cells[last]
      )
        continue;
      const value = cells[base];
      if (!/^\$(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{2})?$/.test(value)) continue;
      const amount = Number(value.replace(/[$,]/g, ""));
      const key = salaryPlayerNameKey(`${cells[first]} ${cells[last]}`);
      if (!key || !Number.isFinite(amount) || amount <= 0 || ambiguous.has(key))
        continue;
      if (salaries.has(key) && salaries.get(key) !== amount) {
        salaries.delete(key);
        ambiguous.add(key);
      } else {
        salaries.set(key, amount);
      }
    }
  }

  if (!salaries.size)
    throw new Error(
      `MLSPA guide has no Minnesota United base salaries for ${season}`,
    );
  return { season, salaries: Object.fromEntries(salaries) };
}
