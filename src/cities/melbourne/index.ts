import type { City, PhotoYear } from "../types";

const photos = (year: number, service: string, maxZoom: number): PhotoYear => ({
  label: String(year),
  year,
  // ArcGIS puts y before x.
  tileUrl: `https://tiles.arcgis.com/tiles/KGdHCCUjGBpOPPac/arcgis/rest/services/${service}/MapServer/tile/{z}/{y}/{x}`,
  maxZoom,
});

export const melbourne: City = {
  id: "melbourne",
  name: "Melbourne",
  country: "Australia",
  timeZone: "Australia/Melbourne",
  osmBorder: "City of Melbourne",
  center: { lat: -37.8136, lon: 144.9631 },
  bounds: { south: -37.852, west: 144.896, north: -37.775, east: 144.992 },
  supports: { owners: false, lobbying: false },
  // From 66 buildings with a first permit between 2018 and 2022 and a final certificate since.
  finishMonths: [
    { upTo: 19, months: [14, 21] },
    { upTo: 99, months: [22, 40] },
    { upTo: Infinity, months: [26, 40] },
  ],
  // The city has newer photos, but not under an open licence.
  photoYears: [photos(2008, "2008_AerialImage", 20), photos(2018, "Imagery_2018", 21)],
  photoCredit: "Photos: City of Melbourne, CC BY 4.0",
  dataCredit: { label: "City of Melbourne Open Data, CC BY 4.0", href: "https://data.melbourne.vic.gov.au" },
  note: "These records cover the City of Melbourne council area only, which is the center and the inner suburbs around it, such as Docklands, Carlton and Kensington.",
  examples: [
    { label: "320 Queen Street", district: "Melbourne", lat: -37.811211, lon: 144.959159 },
    { label: "285 City Road", district: "Southbank", lat: -37.827302, lon: 144.958738 },
    { label: "98 Leicester Street", district: "Carlton", lat: -37.803786, lon: 144.960554 },
    { label: "447 Docklands Drive", district: "Docklands", lat: -37.814899, lon: 144.937951 },
  ],
};
