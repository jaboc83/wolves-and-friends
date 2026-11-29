import assert from "node:assert/strict";
import test from "node:test";
import { loonsCalendarYears } from "../lib/teams/loons/providers.ts";

test("Loons schedule checks the current and next published season", () => {
  assert.deepEqual(loonsCalendarYears("2026-11-29T12:00:00Z"), [2026, 2027]);
});
