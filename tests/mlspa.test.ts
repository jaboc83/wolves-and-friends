import assert from "node:assert/strict";
import test from "node:test";
import { parseMlspaRoster } from "../lib/team-info/mlspa.ts";
import {
  salaryForPlayer,
  salarySeasonLabel,
} from "../lib/team-info/salaryswish.ts";

const row = (
  first: string,
  last: string,
  base: string,
  club = "Minnesota United",
) =>
  `<tr><td>${first}</td><td>${last}</td><td>${club}</td><td>Forward</td><td>${base}</td><td>$8,000,000</td></tr>`;

const guide = (...rows: string[]) => `
  <table class="salary-table">
    <caption>2026 MLS Player Salaries<!-- -->, as of October 9, 2026</caption>
    <thead><tr><th><button>First Name<svg></svg></button></th><th>Last Name</th>
      <th>Club</th><th>Position</th><th>Base Salary</th><th>Guaranteed</th></tr></thead>
    <tbody>${rows.join("")}</tbody>
  </table>
`;

test("MLSPA uses only Minnesota United base salary for the requested calendar year", () => {
  const parsed = parseMlspaRoster(
    guide(
      row("Joaquín", "Pereyra", "$900,000"),
      row("Joaquín", "Pereyra", "$500,000", "Atlanta United"),
      row("Kelvin", "Yeboah", "$1,360,000"),
      row("Unreported", "Player", "—"),
      row("Missing", "Player", "$0"),
    ),
    2026,
  );
  assert.equal(parsed.season, salarySeasonLabel(2026, "soccer/usa.1"));
  assert.equal(salaryForPlayer(parsed.salaries, "Joaquin Pereyra"), 900000);
  assert.equal(salaryForPlayer(parsed.salaries, "Kelvin Yeboah"), 1360000);
  assert.equal(Object.keys(parsed.salaries).length, 2);
});

test("MLSPA ignores conflicting duplicate names and rejects the wrong season or an empty feed", () => {
  const html = guide(
    row("Conflicting", "Name", "$150,000"),
    row("Conflicting", "Name", "$200,000"),
    row("Alec", "Smir", "$113,400"),
  );
  assert.deepEqual(parseMlspaRoster(html, 2026).salaries, {
    "alec smir": 113400,
  });
  assert.throws(() => parseMlspaRoster(html, 2027), /2027/);
  assert.throws(() =>
    parseMlspaRoster(guide(row("Other", "Club", "$1", "Austin FC")), 2026),
  );
  assert.throws(() => parseMlspaRoster("<h1>Maintenance</h1>", 2026));
});
