import type { City } from "../types";

export const miami: City = {
  id: "miami",
  name: "Miami",
  country: "United States",
  timeZone: "America/New_York",
  center: { lat: 25.7743, lon: -80.1937 },
  bounds: { south: 25.705, west: -80.32, north: 25.86, east: -80.13 },
  supports: { workWindows: false, owners: true, lobbying: false },
  photoYears: [{
    label: "2026",
    year: 2026,
    // ArcGIS puts y before x.
    tileUrl: "https://tiles.arcgis.com/tiles/8Pc9XBTAsYuxx9Ny/arcgis/rest/services/MDCImagery/MapServer/tile/{z}/{y}/{x}",
    maxZoom: 20,
  }],
  photoCredit: "Photos: Miami-Dade County",
  dataCredit: { label: "City of Miami Open Data", href: "https://datahub-miamigis.opendata.arcgis.com" },
  addressCredit: "Addresses and owners: Miami-Dade County",
  note: "These records cover the City of Miami only, not Miami Beach or Coral Gables. Miami only publishes a permit once it is issued, so earlier proposals are missing here.",
  examples: [
    { label: "99 SE 5th Street", district: "Miami", lat: 25.768705, lon: -80.191287, lotId: "0102100001020" },
    { label: "2901 NW 2nd Avenue", district: "Miami", lat: 25.804111, lon: -80.199112, lotId: "0131250280510" },
    { label: "3311 Oak Avenue", district: "Miami", lat: 25.730053, lon: -80.24715, lotId: "0141210071440" },
    { label: "280 NW 45th Street", district: "Miami", lat: 25.81684, lon: -80.20136, lotId: "0131240190560" },
  ],
};
