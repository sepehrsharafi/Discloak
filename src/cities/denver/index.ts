import type { City } from "../types";

export const denver: City = {
  id: "denver",
  name: "Denver",
  country: "United States",
  timeZone: "America/Denver",
  center: { lat: 39.7392, lon: -104.9903 },
  bounds: { south: 39.61, west: -105.11, north: 39.92, east: -104.6 },
  supports: { workWindows: false, owners: false, lobbying: false },
  finishMonths: [
    { upTo: 2, months: [6, 14] },
    { upTo: 19, months: [17, 27] },
    { upTo: 99, months: [20, 28] },
    { upTo: Infinity, months: [25, 37] },
  ],
  photoYears: [],
  dataCredit: { label: "Denver Open Data Catalog", href: "https://opendata-geospatialdenver.hub.arcgis.com" },
  note: "Denver only publishes a permit once it is issued, so earlier proposals are missing here.",
  examples: [
    { label: "2777 North Zuni Street", district: "Denver", lat: 39.75761, lon: -105.01599 },
    { label: "96 North Emerson Street", district: "Denver", lat: 39.718171, lon: -104.976741 },
    { label: "1616 North Pearl Street", district: "Denver", lat: 39.74226, lon: -104.979722 },
    { label: "1347 West 9th Avenue", district: "Denver", lat: 39.730714, lon: -105.004693 },
  ],
};
