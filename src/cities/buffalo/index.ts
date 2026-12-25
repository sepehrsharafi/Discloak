import type { City } from "../types";
import { tiled } from "../united-states/photos";

const photos = (year: number) => tiled(year, `https://orthos.its.ny.gov/arcgis/rest/services/wms/${year}/MapServer`, 19);

export const buffalo: City = {
  id: "buffalo",
  name: "Buffalo",
  country: "United States",
  timeZone: "America/New_York",
  center: { lat: 42.8864, lon: -78.8784 },
  bounds: { south: 42.825, west: -78.92, north: 42.967, east: -78.795 },
  supports: { workWindows: false, owners: false, lobbying: false },
  photoYears: [2002, 2005, 2008, 2011, 2014, 2017, 2021, 2024].map(photos),
  photoCredit: "Photos: NYS ITS Geospatial Services",
  dataCredit: { label: "Open Data Buffalo", href: "https://data.buffalony.gov" },
  addressCredit: "Addresses: State of New York",
  note: "Buffalo only publishes a permit once it is issued, so earlier proposals are missing here.",
  examples: [
    { label: "238 Rhode Island Street", district: "Buffalo", lat: 42.908685, lon: -78.891871 },
    { label: "339 Perry Street", district: "Buffalo", lat: 42.873757, lon: -78.86468 },
    { label: "158 Ashley Street", district: "Buffalo", lat: 42.894011, lon: -78.823304 },
    { label: "1681 Main Street", district: "Buffalo", lat: 42.918413, lon: -78.860983 },
  ],
};
