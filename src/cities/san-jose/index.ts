import type { City } from "../types";

export const sanJose: City = {
  id: "san-jose",
  name: "San Jose",
  country: "United States",
  timeZone: "America/Los_Angeles",
  center: { lat: 37.3382, lon: -121.8863 },
  bounds: { south: 37.12, west: -122.05, north: 37.47, east: -121.58 },
  supports: { workWindows: false, owners: false, lobbying: false },
  photoYears: [],
  dataCredit: { label: "City of San José Open Data", href: "https://data.sanjoseca.gov" },
  addressCredit: "Properties: County of Santa Clara",
  note: "San Jose only publishes a permit once it is issued, so earlier proposals are missing here.",
  examples: [
    { label: "278 Sunol Street", district: "San Jose", lat: 37.324302, lon: -121.905428, lotId: "26139045" },
    { label: "1928 Alum Rock Avenue", district: "San Jose", lat: 37.354435, lon: -121.850194, lotId: "48119003" },
    { label: "2884 Alum Rock Avenue", district: "San Jose", lat: 37.36332, lon: -121.831694, lotId: "48420040" },
    { label: "3190 Vesuvius Lane", district: "San Jose", lat: 37.398839, lon: -121.850334, lotId: "58711031" },
  ],
};
