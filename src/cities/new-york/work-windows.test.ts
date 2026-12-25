import { expect, test } from "vitest";
import { type WindowRow, windowsNear } from "./work-windows";

const near = { lat: 40.686172, lon: -73.978456 };
const row = (start: string, change: Partial<WindowRow> = {}): WindowRow => ({
  housenumber: "95",
  streetname: "ROCKWELL PLACE",
  variance_start_date_time: `${start}:00.000`,
  variance_end_date_time: "2026-12-24T23:00:00.000",
  latitude: "40.687308",
  longitude: "-73.979137",
  ...change,
});

test("times stay as New York writes them, earliest first and each once", () => {
  const windows = windowsNear([row("2026-12-24T18:00"), row("2026-12-24T07:00"), row("2026-12-24T18:00")], near, 400);
  expect(windows.map(({ startsAt }) => startsAt)).toEqual(["2026-12-24T07:00:00", "2026-12-24T18:00:00"]);
  expect(windows[0]).toMatchObject({ siteAddress: "95 Rockwell Place", endsAt: "2026-12-24T23:00:00" });
});

test("sites outside the circle or without a location are left out", () => {
  const corner = row("2026-12-24T18:00", { latitude: "40.689700", longitude: "-73.973900" });
  const nowhere = row("2026-12-24T18:00", { latitude: undefined, longitude: undefined });
  expect(windowsNear([corner, nowhere], near, 400)).toEqual([]);
});
