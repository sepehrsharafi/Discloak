import type { City } from "../types";
import { tiled } from "../united-states/photos";

const photos = (year: number) => tiled(year, `https://maps.columbus.gov/arcgis/rest/services/Imagery/Imagery${year}/MapServer`, 20);

export const columbus: City = {
  id: "columbus",
  name: "Columbus",
  country: "United States",
  timeZone: "America/New_York",
  center: { lat: 39.9612, lon: -82.9988 },
  bounds: { south: 39.8, west: -83.21, north: 40.16, east: -82.77 },
  supports: { workWindows: false, owners: false, lobbying: false },
  photoYears: [1995, 2000, 2004, 2009, 2013, 2017, 2021, 2023].map(photos),
  photoCredit: "Photos: City of Columbus, Franklin County Auditor",
  dataCredit: { label: "City of Columbus Open Data", href: "https://opendata.columbus.gov" },
  note: "Columbus only publishes a permit once it is issued, so earlier proposals are missing here.",
  examples: [
    { label: "1515 Gerrard Avenue", district: "Columbus", lat: 39.989971, lon: -83.03318 },
    { label: "501 West Broad Street", district: "Columbus", lat: 39.960438, lon: -83.014029 },
    { label: "50 West Lane Avenue", district: "Columbus", lat: 40.006235, lon: -83.010049 },
    { label: "2310 Goldberry Drive", district: "Columbus", lat: 40.001675, lon: -83.09122 },
  ],
};
