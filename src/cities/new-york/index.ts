import type { City, PhotoYear } from "../types";

const photos = (year: number, service: string, label = String(year)): PhotoYear => ({
  label,
  year,
  // ArcGIS puts y before x.
  tileUrl: `https://tiles.arcgis.com/tiles/yG5s3afENB5iO9fj/arcgis/rest/services/${service}/MapServer/tile/{z}/{y}/{x}`,
  maxZoom: 20,
});

export const newYork: City = {
  id: "new-york",
  name: "New York",
  country: "United States",
  timeZone: "America/New_York",
  famousDistricts: true,
  center: { lat: 40.7033, lon: -73.9881 },
  bounds: { south: 40.49, west: -74.27, north: 40.92, east: -73.68 },
  supports: { workWindows: true, owners: true, lobbying: true },
  finishMonths: [
    { upTo: 2, months: [14, 39] },
    { upTo: 19, months: [22, 49] },
    { upTo: 99, months: [22, 41] },
    { upTo: Infinity, months: [27, 42] },
  ],
  photoYears: [
    photos(1924, "Ortho_1924_Mosaic"),
    photos(1951, "NYC_Orthos_1951"),
    photos(1996, "Ortho_1996_Mosaic"),
    photos(2001, "NYC_Orthos_2001_2", "2001–02"),
    photos(2006, "NYC_Orthos_2006"),
    photos(2012, "NYC_Orthos_2012"),
    photos(2016, "NYC_Orthos_2016"),
    photos(2020, "NYC_Orthos_-_2020"),
    photos(2024, "NYC_Orthos_2024"),
  ],
  photoCredit: "Photos: City of New York",
  dataCredit: { label: "NYC Open Data", href: "https://opendata.cityofnewyork.us" },
  note: "The earliest proposals are zoning applications, which can still change. The rest are filings for a building permit.",
  examples: [
    { label: "300 Ashland Place", district: "Brooklyn", lat: 40.686172, lon: -73.978456, lotId: "3021107501" },
    { label: "350 Park Avenue", district: "Manhattan", lat: 40.758307, lon: -73.973729, lotId: "1012870033" },
    { label: "510 Wyona Street", district: "Brooklyn", lat: 40.665922, lon: -73.891676, lotId: "3038080036" },
    { label: "360 West Fordham Road", district: "Bronx", lat: 40.861, lon: -73.91518, lotId: "2032310265" },
  ],
};
