import type { City } from "../types";

export const chicago: City = {
  id: "chicago",
  name: "Chicago",
  country: "United States",
  timeZone: "America/Chicago",
  center: { lat: 41.8837, lon: -87.6325 },
  bounds: { south: 41.64, west: -87.95, north: 42.03, east: -87.52 },
  supports: { workWindows: false, owners: true, lobbying: true },
  photoYears: [],
  dataCredit: { label: "City of Chicago Data Portal", href: "https://data.cityofchicago.org" },
  addressCredit: "Addresses and owners: Cook County Open Data",
  note: "Chicago only publishes a building permit once it is issued, so earlier proposals are missing here.",
  examples: [
    { label: "370 North Morgan Street", district: "Chicago", lat: 41.888895, lon: -87.65238, lotId: "17084030020000" },
    { label: "3347 North Southport Avenue", district: "Chicago", lat: 41.942996, lon: -87.663759, lotId: "14203180040000" },
    { label: "1723 South Michigan Avenue", district: "Chicago", lat: 41.858386, lon: -87.623799, lotId: "17223020110000" },
    { label: "4307 South Prairie Avenue", district: "Chicago", lat: 41.81633, lon: -87.619637, lotId: "20033040010000" },
  ],
};
