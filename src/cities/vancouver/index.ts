import type { City, PhotoYear } from "../types";

const photos = (year: number, service = `Orthophotos_${year}`, maxZoom = 21): PhotoYear => ({
  label: String(year),
  year,
  // ArcGIS puts y before x.
  tileUrl: `https://tiles.arcgis.com/tiles/qrcTTRTwUoS8N47o/arcgis/rest/services/${service}/MapServer/tile/{z}/{y}/{x}`,
  maxZoom,
});

export const vancouver: City = {
  id: "vancouver",
  name: "Vancouver",
  country: "Canada",
  timeZone: "America/Vancouver",
  center: { lat: 49.2612, lon: -123.1139 },
  bounds: { south: 49.195, west: -123.23, north: 49.32, east: -123.02 },
  supports: { workWindows: false, owners: false, lobbying: false },
  photoYears: [
    photos(1994, undefined, 18),
    photos(1999, undefined, 20),
    photos(2002),
    photos(2006),
    photos(2011),
    photos(2015),
    photos(2018),
    photos(2022),
    photos(2025),
  ],
  photoCredit: "Photos: City of Vancouver, Metro Vancouver",
  dataCredit: {
    label: "Contains information licensed under the Open Government Licence – Vancouver",
    href: "https://opendata.vancouver.ca/pages/licence/",
  },
  note: "Vancouver publishes building permits once they are issued, not proposals, and does not say when a building is finished, so houses are shown for two years and larger buildings for four.",
  examples: [
    { label: "1088 Burnaby Street", district: "Vancouver", lat: 49.279297, lon: -123.132252 },
    { label: "551 East 10th Avenue", district: "Vancouver", lat: 49.261812, lon: -123.092107 },
    { label: "3529 Arbutus Street", district: "Vancouver", lat: 49.254979, lon: -123.153382 },
    { label: "3380 Vanness Avenue", district: "Vancouver", lat: 49.238534, lon: -123.033163 },
  ],
};
