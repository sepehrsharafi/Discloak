import type { City } from "../types";

export const austin: City = {
  id: "austin",
  name: "Austin",
  country: "United States",
  timeZone: "America/Chicago",
  center: { lat: 30.2672, lon: -97.7431 },
  bounds: { south: 30.09, west: -97.94, north: 30.52, east: -97.53 },
  supports: { workWindows: false, owners: false, lobbying: true },
  finishMonths: [
    { upTo: 2, months: [8, 16] },
    { upTo: 19, months: [16, 31] },
    { upTo: 99, months: [23, 35] },
    { upTo: Infinity, months: [26, 40] },
  ],
  // The city's old photos are drawn for a map of Texas only, and the state's take half a minute to appear.
  photoYears: [],
  dataCredit: { label: "City of Austin Open Data", href: "https://data.austintexas.gov" },
  note: "Early proposals are site plans, which can still change. The rest are building permits.",
  examples: [
    { label: "610 Davis Street", district: "Austin", lat: 30.260358, lon: -97.738584 },
    { label: "2011 San Antonio Street", district: "Austin", lat: 30.283346, lon: -97.742847 },
    { label: "4512 Denali Summit Drive", district: "Austin", lat: 30.318994, lon: -97.753226 },
    { label: "1326 Lamar Square Drive", district: "Austin", lat: 30.254862, lon: -97.764745 },
  ],
};
