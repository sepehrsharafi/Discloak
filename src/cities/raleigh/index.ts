import type { City } from "../types";
import { drawn, tiled } from "../united-states/photos";

const photos = (year: number, maxZoom = 19) => drawn(year, `https://maps.raleighnc.gov/images/rest/services/Orthos${year}/ImageServer`, maxZoom);

export const raleigh: City = {
  id: "raleigh",
  name: "Raleigh",
  country: "United States",
  timeZone: "America/New_York",
  center: { lat: 35.7796, lon: -78.6382 },
  bounds: { south: 35.7, west: -78.83, north: 35.98, east: -78.46 },
  supports: { workWindows: false, owners: false, lobbying: false },
  photoYears: [
    photos(1981, 18),
    photos(1988, 18),
    ...[1999, 2005, 2012, 2018, 2022].map((year) => photos(year)),
    tiled(2025, "https://maps.raleighnc.gov/images/rest/services/tiled/Images2025_tiled/ImageServer", 20),
  ],
  photoCredit: "Photos: City of Raleigh",
  dataCredit: { label: "Raleigh Open Data", href: "https://data-ral.opendata.arcgis.com" },
  addressCredit: "Addresses: Wake County",
  note: "Raleigh's records do not include demolitions.",
  examples: [
    { label: "615 East Whitaker Mill Road", district: "Raleigh", lat: 35.807056, lon: -78.631633 },
    { label: "2600 Hillsborough Street", district: "Raleigh", lat: 35.788456, lon: -78.669845 },
    { label: "3111 Warren Avenue", district: "Raleigh", lat: 35.77556, lon: -78.589072 },
    { label: "4431 Amberly Drive", district: "Raleigh", lat: 35.845176, lon: -78.604008 },
  ],
};
