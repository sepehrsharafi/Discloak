import type { City } from "../types";

export const mesa: City = {
  id: "mesa",
  name: "Mesa",
  country: "United States",
  timeZone: "America/Phoenix",
  center: { lat: 33.4152, lon: -111.8315 },
  bounds: { south: 33.3, west: -111.9, north: 33.51, east: -111.58 },
  supports: { workWindows: false, owners: false, lobbying: false },
  finishMonths: [
    { upTo: 2, months: [6, 11] },
    { upTo: 19, months: [17, 26] },
    { upTo: 99, months: [18, 26] },
    { upTo: Infinity, months: [22, 31] },
  ],
  photoYears: [],
  dataCredit: { label: "City of Mesa Open Data", href: "https://citydata.mesaaz.gov" },
  note: "Mesa's records do not include demolitions.",
  examples: [
    { label: "8264 East Elliot Road", district: "Mesa", lat: 33.350863, lon: -111.655656 },
    { label: "311 West Main Street", district: "Mesa", lat: 33.414879, lon: -111.839207 },
    { label: "48 East Bates Street", district: "Mesa", lat: 33.455254, lon: -111.82957 },
    { label: "3019 East Evergreen Street", district: "Mesa", lat: 33.432208, lon: -111.765954 },
  ],
};
