import type { City } from "../types";

export const cincinnati: City = {
  id: "cincinnati",
  name: "Cincinnati",
  country: "United States",
  timeZone: "America/New_York",
  center: { lat: 39.1031, lon: -84.512 },
  bounds: { south: 39.05, west: -84.72, north: 39.23, east: -84.36 },
  supports: { workWindows: false, owners: false, lobbying: false },
  finishMonths: [
    { upTo: 2, months: [12, 23] },
    { upTo: 19, months: [13, 19] },
    { upTo: 99, months: [21, 28] },
    { upTo: Infinity, months: [21, 42] },
  ],
  photoYears: [],
  dataCredit: { label: "Open Data Cincinnati", href: "https://data.cincinnati-oh.gov" },
  addressCredit: "Addresses: State of Ohio",
  note: "These records cover the City of Cincinnati only, not its suburbs.",
  examples: [
    { label: "2772 Three Oaks Lane", district: "Cincinnati", lat: 39.157785, lon: -84.437536 },
    { label: "2354 Reading Road", district: "Cincinnati", lat: 39.124054, lon: -84.501056 },
    { label: "522 York Street", district: "Cincinnati", lat: 39.117201, lon: -84.525562 },
    { label: "1637 Clayton Street", district: "Cincinnati", lat: 39.128222, lon: -84.475896 },
  ],
};
