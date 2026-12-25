import type { City } from "../types";

export const sanFrancisco: City = {
  id: "san-francisco",
  name: "San Francisco",
  country: "United States",
  timeZone: "America/Los_Angeles",
  center: { lat: 37.7793, lon: -122.4148 },
  bounds: { south: 37.7, west: -122.52, north: 37.835, east: -122.35 },
  supports: { workWindows: false, owners: false, lobbying: false },
  finishMonths: [
    { upTo: 2, months: [29, 55] },
    { upTo: 19, months: [28, 47] },
    { upTo: 99, months: [32, 58] },
    { upTo: Infinity, months: [36, 54] },
  ],
  photoYears: [],
  dataCredit: { label: "DataSF", href: "https://data.sfgov.org" },
  note: "Early proposals are planning applications, which can still change. The rest are building permits.",
  examples: [
    { label: "880 McAllister Street", district: "San Francisco", lat: 37.779592, lon: -122.425087 },
    { label: "490 Brannan Street", district: "San Francisco", lat: 37.778568, lon: -122.396466 },
    { label: "5250 3rd Street", district: "San Francisco", lat: 37.729996, lon: -122.392769 },
    { label: "524 Howard Street", district: "San Francisco", lat: 37.788223, lon: -122.397017 },
  ],
};
