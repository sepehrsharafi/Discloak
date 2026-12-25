import type { City, PhotoYear } from "../types";

const photos = (year: number, service: string, maxZoom: number, label = String(year)): PhotoYear => ({
  label,
  year,
  // ArcGIS puts y before x.
  tileUrl: `https://tiles.arcgis.com/tiles/hGdibHYSPO59RG1h/arcgis/rest/services/${service}/MapServer/tile/{z}/{y}/{x}`,
  maxZoom,
});

export const boston: City = {
  id: "boston",
  name: "Boston",
  country: "United States",
  timeZone: "America/New_York",
  center: { lat: 42.3554, lon: -71.0603 },
  bounds: { south: 42.225, west: -71.195, north: 42.4, east: -70.98 },
  supports: { workWindows: false, owners: true, lobbying: false },
  finishMonths: [
    { upTo: 2, months: [11, 22] },
    { upTo: 19, months: [13, 25] },
    { upTo: 99, months: [20, 32] },
    { upTo: Infinity, months: [26, 36] },
  ],
  photoYears: [
    photos(2001, "orthos_2001_tile_package", 19),
    photos(2005, "orthos2005_tile_package", 19),
    photos(2008, "coq0809_from_sids_package", 19),
    photos(2013, "USGS_Orthos_2013_2014", 20),
    photos(2019, "USGS_Orthos_2019", 20),
    photos(2021, "orthos2021", 20),
    photos(2023, "orthos2023", 20),
    photos(2025, "Massachusetts_Aerial_Imagery_2025", 20),
  ],
  photoCredit: "Photos: MassGIS, USGS",
  dataCredit: { label: "Analyze Boston, City of Boston", href: "https://data.boston.gov" },
  note: "Proposals are the larger projects the planning board reviews. Smaller buildings appear once they have a permit.",
  examples: [
    { label: "1 Harvard Avenue", district: "Allston", lat: 42.355107, lon: -71.132908 },
    { label: "354 E Street", district: "South Boston", lat: 42.338936, lon: -71.048502 },
    { label: "7-11 Curtis Street", district: "East Boston", lat: 42.38297, lon: -71.020917, lotId: "0100750000" },
    { label: "157 Humboldt Avenue", district: "Dorchester", lat: 42.314372, lon: -71.088904 },
  ],
};
