import type { City } from "../types";

export const milwaukee: City = {
  id: "milwaukee",
  name: "Milwaukee",
  country: "United States",
  timeZone: "America/Chicago",
  center: { lat: 43.0389, lon: -87.9065 },
  bounds: { south: 42.92, west: -88.075, north: 43.195, east: -87.86 },
  supports: { workWindows: false, owners: false, lobbying: false },
  photoYears: [],
  dataCredit: { label: "City of Milwaukee Open Data", href: "https://data.milwaukee.gov" },
  addressCredit: "Addresses: Milwaukee County",
  note: "Milwaukee's table runs about half a year behind, and has no demolitions or proposals.",
  examples: [
    { label: "2101 West Brown Street", district: "Milwaukee", lat: 43.056149, lon: -87.939068 },
    { label: "3134 North Richards Street", district: "Milwaukee", lat: 43.075621, lon: -87.907328 },
    { label: "2519 North 34th Street", district: "Milwaukee", lat: 43.064743, lon: -87.956625 },
    { label: "135 East Becher Street", district: "Milwaukee", lat: 43.006257, lon: -87.91003 },
  ],
};
