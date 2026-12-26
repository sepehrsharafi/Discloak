import type { City, PhotoYear } from "../types";

/** The city's image server fits any photo to the map while you wait. */
const drawn = (year: number): PhotoYear => ({
  label: String(year),
  year,
  tileUrl: `https://imagery.dcgis.dc.gov/dcgis/rest/services/Ortho/Ortho_${year}/ImageServer/exportImage?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=256,256&format=jpg&f=image`,
  maxZoom: 19,
});

const tiled = (year: number): PhotoYear => ({
  label: String(year),
  year,
  // ArcGIS puts y before x.
  tileUrl: `https://maps2.dcgis.dc.gov/dcgis/rest/services/DCGIS_DATA/Ortho${year}_WebMercator/MapServer/tile/{z}/{y}/{x}`,
  maxZoom: 20,
});

export const washington: City = {
  id: "washington",
  name: "Washington",
  country: "United States",
  state: "DC",
  timeZone: "America/New_York",
  osmBorder: "District of Columbia",
  center: { lat: 38.9012, lon: -77.0317 },
  bounds: { south: 38.79, west: -77.12, north: 38.996, east: -76.909 },
  supports: { owners: true, lobbying: false },
  photoYears: [drawn(1927), drawn(1995), drawn(2002), tiled(2010), tiled(2013), tiled(2017), tiled(2021), tiled(2025)],
  photoCredit: "Photos: DC GIS, CC BY 4.0",
  dataCredit: { label: "Open Data DC, CC BY 4.0", href: "https://opendata.dc.gov" },
  addressCredit: "Large projects: Washington DC Economic Partnership",
  note: "Proposals are large projects from a list of 2025. Smaller buildings appear once they have a permit.",
  examples: [
    { label: "740 Howard Road SE", district: "Washington", lat: 38.864669, lon: -76.998782, lotId: "5860-0099" },
    { label: "4233 7th Street SE", district: "Washington", lat: 38.826588, lon: -76.997594, lotId: "6208-0829" },
    { label: "2250 8th Street NW", district: "Washington", lat: 38.919847, lon: -77.023392, lotId: "2873-1112" },
    { label: "2365 Rhode Island Avenue NE", district: "Washington", lat: 38.930337, lon: -76.972815, lotId: "4249-0020" },
  ],
};
