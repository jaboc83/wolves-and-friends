import assert from "node:assert/strict";
import test from "node:test";
import {
  loonsCalendarUrls,
  loonsCalendarYears,
} from "../lib/teams/loons/providers.ts";

test("Loons schedule checks the current and next published season", () => {
  assert.deepEqual(loonsCalendarYears("2026-11-29T12:00:00Z"), [2026, 2027]);
});

test("Loons schedule discovers the club's published calendar link", () => {
  assert.deepEqual(
    loonsCalendarUrls(
      "2026-11-29T12:00:00Z",
      `<a href="https://calendar.google.com/calendar/render?cid=webcal%3A%2F%2Fcontent.mnufc.tech%2Fcalendars%2FMNUFC_2027_Sprint_Schedule.ics">Google</a>
       <a href="https://content.mnufc.tech/calendars/MNUFC_2027_Sprint_Schedule.ics">Download</a>
       <a href="https://attacker.example/schedule.ics">Ignore</a>`,
    ),
    [
      "https://images.mlssoccer.com/raw/upload/assets/min/calendar/mnufc2026.ics",
      "https://images.mlssoccer.com/raw/upload/assets/min/calendar/mnufc2027.ics",
      "https://content.mnufc.tech/calendars/MNUFC_2027_Sprint_Schedule.ics",
    ],
  );
});
