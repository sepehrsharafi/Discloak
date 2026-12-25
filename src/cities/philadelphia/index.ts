import type { City, PhotoYear } from "../types";

const photos = (year: number, service: string, maxZoom = 20): PhotoYear => ({
  label: String(year),
  year,
  // ArcGIS puts y before x.
  tileUrl: `https://tiles.arcgis.com/tiles/fLeGjb7u4uXqeF9q/arcgis/rest/services/CityImagery_${service}/MapServer/tile/{z}/{y}/{x}`,
  maxZoom,
});

export const philadelphia: City = {
  id: "philadelphia",
  name: "Philadelphia",
  country: "United States",
  timeZone: "America/New_York",
  center: { lat: 39.9526, lon: -75.1635 },
  bounds: { south: 39.865, west: -75.285, north: 40.14, east: -74.955 },
  supports: { workWindows: false, owners: true, lobbying: false },
  finishMonths: [
    { upTo: 2, months: [13, 31] },
    { upTo: 19, months: [15, 31] },
    { upTo: 99, months: [22, 39] },
    { upTo: Infinity, months: [29, 47] },
  ],
  photoYears: [
    photos(1928, "1928_RPF", 19),
    photos(1996, "1996_6in"),
    photos(2004, "2004_6in"),
    photos(2008, "2008_3in"),
    photos(2012, "2012_3in"),
    photos(2016, "2016_3in"),
    photos(2020, "2020_3in"),
    photos(2025, "2025_3in"),
  ],
  photoCredit: "Photos: City of Philadelphia, PhilaGeoHistory Network",
  dataCredit: { label: "OpenDataPhilly, City of Philadelphia", href: "https://opendataphilly.org" },
  note: "Early plans are zoning permits, which come before the building permit. Philadelphia only publishes a permit once it is issued.",
  examples: [
    { label: "1440 North Front Street", district: "Philadelphia", lat: 39.972715, lon: -75.135292, lotId: "182031600" },
    { label: "1348 South 32nd Street", district: "Philadelphia", lat: 39.936963, lon: -75.19716, lotId: "881001364" },
    { label: "2221 North Front Street", district: "Philadelphia", lat: 39.983864, lon: -75.132141, lotId: "881000052" },
    { label: "5322 Germantown Avenue", district: "Philadelphia", lat: 40.032233, lon: -75.169731, lotId: "881000384" },
  ],
};
