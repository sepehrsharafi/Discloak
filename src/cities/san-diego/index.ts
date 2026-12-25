import type { City } from "../types";

export const sanDiego: City = {
  id: "san-diego",
  name: "San Diego",
  country: "United States",
  timeZone: "America/Los_Angeles",
  center: { lat: 32.7174, lon: -117.1611 },
  bounds: { south: 32.53, west: -117.29, north: 33.12, east: -116.9 },
  supports: { workWindows: false, owners: false, lobbying: false },
  photoYears: [],
  dataCredit: { label: "City of San Diego Open Data", href: "https://data.sandiego.gov" },
  addressCredit: "Addresses: SanGIS",
  note: "These records cover the City of San Diego only. Chula Vista, Coronado, La Mesa and other cities around it keep their own. Most permits have no page of their own, so the record link leads to the full table.",
  examples: [
    { label: "3703 4th Avenue", district: "San Diego", lat: 32.745366, lon: -117.161394 },
    { label: "4060 Oregon Street", district: "San Diego", lat: 32.751464, lon: -117.135463 },
    { label: "1452 K Street", district: "San Diego", lat: 32.708682, lon: -117.150885 },
    { label: "2150 Everett Avenue", district: "San Diego", lat: 32.704539, lon: -117.134299 },
  ],
};
