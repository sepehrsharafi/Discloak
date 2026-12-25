import type { City } from "../types";

export const dallas: City = {
  id: "dallas",
  name: "Dallas",
  country: "United States",
  timeZone: "America/Chicago",
  center: { lat: 32.7767, lon: -96.797 },
  bounds: { south: 32.61, west: -97, north: 33.03, east: -96.46 },
  supports: { workWindows: false, owners: false, lobbying: false },
  // The state's old photos take half a minute to appear.
  photoYears: [],
  dataCredit: { label: "City of Dallas Open Data", href: "https://www.dallasopendata.com" },
  note: "Dallas only publishes a permit once it is issued, so earlier proposals are missing here. It does not say when a building is finished either.",
  examples: [
    { label: "2220 South Ervay Street", district: "Dallas", lat: 32.767981, lon: -96.783333 },
    { label: "800 Comal Street", district: "Dallas", lat: 32.756895, lon: -96.812016 },
    { label: "1500 Caddo Street", district: "Dallas", lat: 32.797551, lon: -96.783169 },
    { label: "505 West 8th Street", district: "Dallas", lat: 32.748397, lon: -96.831204 },
  ],
};
