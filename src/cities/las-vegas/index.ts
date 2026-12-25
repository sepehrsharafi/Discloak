import type { City } from "../types";
import { drawn } from "../united-states/photos";

const photos = (year: number, service: string, maxZoom = 19) => drawn(year, `https://maps.clarkcountynv.gov/arcgis_images/rest/services/CACHED/${service}/MapServer`, maxZoom);

export const lasVegas: City = {
  id: "las-vegas",
  name: "Las Vegas",
  country: "United States",
  timeZone: "America/Los_Angeles",
  center: { lat: 36.1716, lon: -115.1391 },
  bounds: { south: 36.12, west: -115.43, north: 36.39, east: -115.06 },
  supports: { workWindows: false, owners: false, lobbying: false },
  photoYears: [
    photos(1990, "imagesOrtho90", 17),
    photos(1999, "imagesS99", 18),
    photos(2004, "imagesS04"),
    photos(2009, "imagesS09"),
    photos(2014, "imagesS14"),
    photos(2019, "ImagesS19"),
  ],
  hasOldPhotosOnly: true,
  photoCredit: "Photos: Clark County GIS",
  dataCredit: { label: "City of Las Vegas Open Data", href: "https://opendataportal-lasvegas.opendata.arcgis.com" },
  note: "These records cover the City of Las Vegas only. The Strip belongs to Clark County, which is not included.",
  examples: [
    { label: "1415 South Commerce Street", district: "Las Vegas", lat: 36.15463, lon: -115.15519 },
    { label: "6430 Bullring Lane", district: "Las Vegas", lat: 36.270824, lon: -115.2345 },
    { label: "5815 St Giles Court", district: "Las Vegas", lat: 36.28196, lon: -115.220559 },
    { label: "6105 North Durango Drive", district: "Las Vegas", lat: 36.272343, lon: -115.279896 },
  ],
};
