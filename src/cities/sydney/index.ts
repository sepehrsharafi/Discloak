import type { City, PhotoYear } from "../types";

const historicPhotos = (year: number): PhotoYear => ({
  label: String(year),
  year,
  // ArcGIS puts y before x.
  tileUrl: `https://portal.spatial.nsw.gov.au/tileservices/Hosted/HistoricalImagery${year}/MapServer/tile/{z}/{y}/{x}`,
  maxZoom: 18,
});

export const sydney: City = {
  id: "sydney",
  name: "Sydney",
  country: "Australia",
  timeZone: "Australia/Sydney",
  center: { lat: -33.8688, lon: 151.2093 },
  // From Campbelltown to Brooklyn on the Hawkesbury, and from the Nepean to the sea.
  bounds: { south: -34.25, west: 150.55, north: -33.4, east: 151.36 },
  supports: { workWindows: false, owners: false, lobbying: false },
  // From 6,100 new buildings with a first permit between April 2022 and October
  // 2023, counted to their last occupation certificate.
  finishMonths: [
    { upTo: 2, months: [15, 28] },
    { upTo: 19, months: [14, 29] },
    { upTo: 99, months: [16, 31] },
    { upTo: Infinity, months: [26, 40] },
  ],
  // All of them cover the city within 10 km of the center. Farther out the older ones have gaps.
  photoYears: [
    ...[1943, 1955, 1971, 1986, 1991, 2005].map(historicPhotos),
    {
      label: "2021–23",
      year: 2021,
      tileUrl: "https://maps.six.nsw.gov.au/arcgis/rest/services/public/NSW_Imagery/MapServer/tile/{z}/{y}/{x}",
      maxZoom: 21,
    },
  ],
  photoCredit: "Photos: © State of New South Wales (Spatial Services)",
  dataCredit: {
    label: "NSW Planning Portal, © State of New South Wales, CC BY",
    href: "https://data.nsw.gov.au/data/dataset/online-da-data-api",
  },
  note: "The state publishes when an application was decided but not how, so approved plans can be missing here until they get a permit.",
  examples: [
    { label: "41 Knox Street", district: "Double Bay", lat: -33.876585, lon: 151.242131 },
    { label: "34 Hassall Street", district: "Parramatta", lat: -33.817265, lon: 151.011038 },
    { label: "49 Hall Street", district: "Bondi Beach", lat: -33.889976, lon: 151.272571 },
    { label: "71 Willoughby Road", district: "Crows Nest", lat: -33.824985, lon: 151.201212 },
  ],
};
