import type { City } from "../types";

export const calgary: City = {
  id: "calgary",
  name: "Calgary",
  country: "Canada",
  timeZone: "America/Edmonton",
  center: { lat: 51.0453, lon: -114.0581 },
  bounds: { south: 50.84, west: -114.32, north: 51.215, east: -113.855 },
  supports: { workWindows: false, owners: false, lobbying: false },
  finishMonths: [
    { upTo: 2, months: [6, 8] },
    { upTo: 19, months: [7, 14] },
    { upTo: 99, months: [14, 32] },
    { upTo: Infinity, months: [19, 40] },
  ],
  // The city puts photos of many years online, but reserves all rights to them.
  photoYears: [],
  dataCredit: {
    label: "Contains information licensed under the Open Government Licence – City of Calgary",
    href: "https://data.calgary.ca/stories/s/u45n-7awa",
  },
  note: "Calgary approves a building in two steps: a development permit for the plans, then a building permit for the work.",
  examples: [
    { label: "321 10 Street NW", district: "Calgary", lat: 51.054918, lon: -114.086095 },
    { label: "2817 Edmonton Trail NE", district: "Calgary", lat: 51.077411, lon: -114.055685 },
    { label: "509 14 Avenue SW", district: "Calgary", lat: 51.039654, lon: -114.072068 },
    { label: "110 Lucas Avenue NW", district: "Calgary", lat: 51.188486, lon: -114.072444 },
  ],
};
