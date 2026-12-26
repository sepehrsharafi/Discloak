import type { City } from "../types";

export const montreal: City = {
  id: "montreal",
  name: "Montréal",
  country: "Canada",
  timeZone: "America/Toronto",
  osmBorder: "Montréal",
  center: { lat: 45.5088, lon: -73.5673 },
  bounds: { south: 45.4, west: -73.98, north: 45.71, east: -73.47 },
  supports: { owners: false, lobbying: false },
  // The city's and the region's aerial photos are not free to reuse as map tiles.
  photoYears: [],
  dataCredit: { label: "Ville de Montréal, open data (CC BY 4.0)", href: "https://donnees.montreal.ca" },
  note: "These are building permits from the last few years. The city does not say when work is finished, so some may be done already.",
  examples: [
    { label: "550 rue Sainte-Catherine Est", district: "Ville-Marie", lat: 45.515069, lon: -73.559063 },
    { label: "5009 rue Buchan", district: "Côte-des-Neiges–Notre-Dame-de-Grâce", lat: 45.497734, lon: -73.650786 },
    { label: "1885 avenue de l'Église", district: "Le Sud-Ouest", lat: 45.464008, lon: -73.589277 },
    { label: "1930 rue Bourdon", district: "Saint-Laurent", lat: 45.499669, lon: -73.674123 },
  ],
};
