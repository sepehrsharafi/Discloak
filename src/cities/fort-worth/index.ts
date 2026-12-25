import type { City } from "../types";

export const fortWorth: City = {
  id: "fort-worth",
  name: "Fort Worth",
  country: "United States",
  timeZone: "America/Chicago",
  center: { lat: 32.7532, lon: -97.3327 },
  bounds: { south: 32.55, west: -97.6, north: 33.05, east: -97.03 },
  supports: { workWindows: false, owners: false, lobbying: false },
  // The state's old photos take half a minute to appear.
  photoYears: [],
  dataCredit: { label: "City of Fort Worth Open Data", href: "https://data.fortworthtexas.gov" },
  addressCredit: "Addresses: Texas Geographic Information Office",
  note: "Houses on brand-new streets are missing until Texas lists their addresses. Demolitions are not in these records.",
  examples: [
    { label: "1509 Amanda Avenue", district: "Fort Worth", lat: 32.729734, lon: -97.249629 },
    { label: "1701 South University Drive", district: "Fort Worth", lat: 32.726513, lon: -97.360855 },
    { label: "2900 West Berry Street", district: "Fort Worth", lat: 32.706348, lon: -97.358595 },
    { label: "601 Harrold Street", district: "Fort Worth", lat: 32.752348, lon: -97.348549 },
  ],
};
