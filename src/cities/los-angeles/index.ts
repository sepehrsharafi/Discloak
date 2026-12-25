import type { City } from "../types";

export const losAngeles: City = {
  id: "los-angeles",
  name: "Los Angeles",
  country: "United States",
  timeZone: "America/Los_Angeles",
  center: { lat: 34.0489, lon: -118.2518 },
  bounds: { south: 33.7, west: -118.67, north: 34.34, east: -118.15 },
  supports: { workWindows: false, owners: false, lobbying: true },
  finishMonths: [
    { upTo: 2, months: [12, 24] },
    { upTo: 19, months: [18, 34] },
    { upTo: 99, months: [27, 40] },
    { upTo: Infinity, months: [33, 40] },
  ],
  // The county has photos of several years, but they come from a paid programme with no open licence.
  photoYears: [],
  dataCredit: { label: "City of Los Angeles Open Data, CC BY 4.0", href: "https://data.lacity.org" },
  note: "These records cover the City of Los Angeles only. Santa Monica, Beverly Hills, West Hollywood and other cities around it keep their own.",
  examples: [
    { label: "1928 South Federal Avenue", district: "Los Angeles", lat: 34.03906, lon: -118.44894 },
    { label: "5151 North Denny Avenue", district: "Los Angeles", lat: 34.16408, lon: -118.36491 },
    { label: "917 West Olympic Boulevard", district: "Los Angeles", lat: 34.04583, lon: -118.26632 },
    { label: "6381 West Hollywood Boulevard", district: "Los Angeles", lat: 34.10177, lon: -118.32913 },
  ],
};
