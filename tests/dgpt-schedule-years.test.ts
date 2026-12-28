import assert from "node:assert/strict";
import test from "node:test";
import { dgptScheduleUrl } from "../lib/feeds/dgpt-schedule-url.ts";
import { discEvents } from "../lib/games/event-seed.ts";

test("DGPT schedule requests are explicitly scoped to a published year", () => {
  const url = new URL(dgptScheduleUrl("https://www.dgpt.com/schedule/", 2027));
  assert.equal(url.origin, "https://www.dgpt.com");
  assert.equal(url.pathname, "/schedule/");
  assert.equal(url.searchParams.get("eventCriteria"), "full_schedule");
  assert.equal(url.searchParams.get("eventType"), "all");
  assert.equal(url.searchParams.get("eventYear"), "2027");
});

test("the verified fallback retains the complete published 2027 DGPT calendar", () => {
  const events = discEvents.filter((event) => event.name.startsWith("2027 "));
  assert.equal(events.length, 35);
  assert.equal(new Set(events.map((event) => event.id)).size, events.length);
  assert.equal(events[0].name, "2027 Cherry Blossom Open");
  assert.equal(events[0].date, "2027-02-26T12:00:00-05:00");
  assert.equal(events.at(-1)?.name, "2027 Powerball Cup");
  assert.equal(events.at(-1)?.endDate, "2027-11-07T12:00:00-05:00");
  assert.ok(
    events.every(
      (event) =>
        event.sourceName === "DGPT verified schedule snapshot · Dec 28, 2026",
    ),
  );
});
