import type { City, PhotoYear } from "../types";

const photos = (year: number, service: string, maxZoom = 20): PhotoYear => ({
  label: String(year),
  year,
  // ArcGIS puts y before x.
  tileUrl: `https://gis.toronto.ca/arcgis/rest/services/basemap/cot_${service}/MapServer/tile/{z}/{y}/{x}`,
  maxZoom,
});

export const toronto: City = {
  id: "toronto",
  name: "Toronto",
  country: "Canada",
  timeZone: "America/Toronto",
  center: { lat: 43.6612, lon: -79.3832 },
  bounds: { south: 43.58, west: -79.64, north: 43.86, east: -79.11 },
  supports: { workWindows: false, owners: false, lobbying: true },
  photoYears: [
    photos(1939, "historic_aerial_1939", 19),
    photos(1954, "historic_aerial_1954", 19),
    photos(1965, "historic_aerial_1965", 19),
    photos(1978, "historic_aerial_1978", 19),
    photos(2005, "ortho_2005_color_20cm"),
    photos(2012, "ortho_2012_color_5cm"),
    photos(2018, "ortho_2018_color_8cm"),
    photos(2022, "ortho_2022_color_8cm"),
    photos(2025, "ortho_2025_color_8cm"),
  ],
  photoCredit: "Photos: City of Toronto",
  dataCredit: {
    label: "Contains information licensed under the Open Government Licence – Toronto",
    href: "https://open.toronto.ca/open-data-licence/",
  },
  note: "Proposals are planning applications, which can still change. The rest are building permits.",
  examples: [
    { label: "771 Yonge Street", district: "Toronto", lat: 43.671192, lon: -79.386904 },
    { label: "18 Brownlow Avenue", district: "Toronto", lat: 43.706417, lon: -79.391268 },
    { label: "120 Church Street", district: "Toronto", lat: 43.652119, lon: -79.375579 },
    { label: "39 Newcastle Street", district: "Etobicoke", lat: 43.617798, lon: -79.496665 },
  ],
};
