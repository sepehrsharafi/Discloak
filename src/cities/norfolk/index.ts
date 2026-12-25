import type { City } from "../types";
import { tiled } from "../united-states/photos";

const photos = (year: number) =>
  tiled(year, `https://vginmaps.vdem.virginia.gov/arcgis/rest/services/VBMP_Imagery/VBMP${year}_WGS/MapServer`, 18);

export const norfolk: City = {
  id: "norfolk",
  name: "Norfolk",
  country: "United States",
  timeZone: "America/New_York",
  center: { lat: 36.8508, lon: -76.2859 },
  bounds: { south: 36.82, west: -76.345, north: 36.97, east: -76.175 },
  supports: { workWindows: false, owners: false, lobbying: false },
  photoYears: [2002, 2006, 2009, 2013, 2017, 2021, 2025].map(photos),
  photoCredit: "Photos: Virginia Geographic Information Network (VGIN)",
  dataCredit: { label: "City of Norfolk Open Data", href: "https://data.norfolk.gov" },
  addressCredit: "Addresses: Virginia Geographic Information Network",
  note: "These records do not say how tall a building will be.",
  examples: [
    { label: "430 Church Street", district: "Norfolk", lat: 36.85005, lon: -76.281676 },
    { label: "855 Lexington Street", district: "Norfolk", lat: 36.86242, lon: -76.274709 },
    { label: "2612 Munson Street", district: "Norfolk", lat: 36.87413, lon: -76.29223 },
    { label: "1317 Selden Avenue", district: "Norfolk", lat: 36.829453, lon: -76.266811 },
  ],
};
