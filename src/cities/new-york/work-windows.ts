import type { LatLon, WorkWindow } from "../types";
import { wallClock } from "@/lib/clock";
import { boundsAround, distanceBetween } from "@/lib/geo";
import { buildingAddress } from "./addresses";
import { newYork } from "./index";
import { datasets, fetchRows, text } from "./socrata";

const DAYS_AHEAD = 7;
const DAY = 24 * 60 * 60 * 1000;

export type WindowRow = {
  housenumber?: string;
  streetname?: string;
  variance_start_date_time: string;
  variance_end_date_time: string;
  latitude?: string;
  longitude?: string;
};

/** The windows inside the circle, each once, earliest first. */
export function windowsNear(rows: WindowRow[], near: LatLon, radius: number): WorkWindow[] {
  const windows = new Map<string, WorkWindow>();
  for (const row of rows) {
    const location = { lat: Number(row.latitude), lon: Number(row.longitude) };
    if (!location.lat || !location.lon || distanceBetween(near, location) > radius) continue;
    const siteAddress = buildingAddress(row.housenumber, row.streetname ?? "");
    const startsAt = row.variance_start_date_time.slice(0, 19);
    const endsAt = row.variance_end_date_time.slice(0, 19);
    // Several permits can cover the same hours at one site.
    windows.set(`${siteAddress}|${startsAt}|${endsAt}`, { siteAddress, ...location, startsAt, endsAt });
  }
  return [...windows.values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export async function fetchWorkWindows(near: LatLon, radius: number): Promise<WorkWindow[]> {
  const { south, north, west, east } = boundsAround(near, radius);
  const now = Date.now();
  const inNewYork = (moment: number) => text(wallClock(newYork.timeZone, new Date(moment)));
  const rows = await fetchRows<WindowRow>(datasets.workWindows, {
    select: "housenumber,streetname,variance_start_date_time,variance_end_date_time,latitude,longitude",
    where: [
      "ahvpermitstatus='AHV Permit Issued'",
      `variance_end_date_time > ${inNewYork(now)}`,
      `variance_start_date_time < ${inNewYork(now + DAYS_AHEAD * DAY)}`,
      `latitude between ${south} and ${north}`,
      `longitude between ${west} and ${east}`,
    ].join(" and "),
  });
  return windowsNear(rows, near, radius);
}
