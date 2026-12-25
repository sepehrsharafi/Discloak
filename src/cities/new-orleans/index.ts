import type { City } from "../types";

export const newOrleans: City = {
  id: "new-orleans",
  name: "New Orleans",
  country: "United States",
  timeZone: "America/Chicago",
  center: { lat: 29.9511, lon: -90.0715 },
  bounds: { south: 29.86, west: -90.145, north: 30.08, east: -89.72 },
  supports: { workWindows: false, owners: false, lobbying: false },
  photoYears: [],
  dataCredit: { label: "City of New Orleans Open Data", href: "https://data.nola.gov" },
  note: "New Orleans only publishes a permit once it is issued, so earlier proposals are missing here.",
  examples: [
    { label: "1141 Esplanade Avenue", district: "New Orleans", lat: 29.966553, lon: -90.064214 },
    { label: "1304 Saint Charles Avenue", district: "New Orleans", lat: 29.940225, lon: -90.074377 },
    { label: "3401 Erato Street", district: "New Orleans", lat: 29.951125, lon: -90.09247 },
    { label: "2209 Washington Avenue", district: "New Orleans", lat: 29.936186, lon: -90.089722 },
  ],
};
