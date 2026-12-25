import type { City } from "../types";

export const edmonton: City = {
  id: "edmonton",
  name: "Edmonton",
  country: "Canada",
  timeZone: "America/Edmonton",
  center: { lat: 53.5456, lon: -113.4903 },
  bounds: { south: 53.335, west: -113.72, north: 53.72, east: -113.27 },
  supports: { workWindows: false, owners: false, lobbying: false },
  finishMonths: [
    { upTo: 2, months: [6, 9] },
    { upTo: 19, months: [8, 14] },
    { upTo: Infinity, months: [14, 23] },
  ],
  // The city's photos are open, but its server only lets a few websites load them.
  photoYears: [],
  dataCredit: {
    label: "Contains information licensed under the Open Government Licence – City of Edmonton",
    href: "https://data.edmonton.ca/stories/s/msh8-if28",
  },
  note: "Edmonton approves a building in two steps: a development permit for the plans, then a building permit for the work.",
  examples: [
    { label: "7830 109 Street NW", district: "Edmonton", lat: 53.514937, lon: -113.512425 },
    { label: "9523 155 Street NW", district: "Edmonton", lat: 53.532229, lon: -113.588485 },
    { label: "6655 Alpha Boulevard NW", district: "Edmonton", lat: 53.569938, lon: -113.516782 },
    { label: "351 Clareview Station Drive NW", district: "Edmonton", lat: 53.604663, lon: -113.408847 },
  ],
};
