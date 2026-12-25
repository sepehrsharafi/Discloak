import type { City } from "../types";

export const nashville: City = {
  id: "nashville",
  name: "Nashville",
  country: "United States",
  timeZone: "America/Chicago",
  center: { lat: 36.1627, lon: -86.7816 },
  bounds: { south: 35.96, west: -87.06, north: 36.41, east: -86.51 },
  supports: { workWindows: false, owners: false, lobbying: false },
  photoYears: [],
  dataCredit: { label: "Nashville Open Data", href: "https://data.nashville.gov" },
  addressCredit: "Addresses: State of Tennessee",
  note: "Nashville does not say when a building is finished, so a few may be done already.",
  examples: [
    { label: "1425 4th Avenue South", district: "Nashville", lat: 36.138606, lon: -86.762651 },
    { label: "1401 Church Street", district: "Nashville", lat: 36.157696, lon: -86.791639 },
    { label: "661 Joseph Avenue", district: "Nashville", lat: 36.18207, lon: -86.772554 },
    { label: "620 Summer Place", district: "Nashville", lat: 36.166025, lon: -86.757409 },
  ],
};
