import type { City } from "../types";

export const arlington: City = {
  id: "arlington",
  name: "Arlington",
  country: "United States",
  timeZone: "America/Chicago",
  center: { lat: 32.7357, lon: -97.1081 },
  bounds: { south: 32.58, west: -97.24, north: 32.82, east: -97.03 },
  supports: { workWindows: false, owners: false, lobbying: false },
  // The state's old photos take half a minute to appear.
  photoYears: [],
  dataCredit: { label: "City of Arlington Open Data", href: "https://opendata.arlingtontx.gov" },
  addressCredit: "Addresses: Texas Geographic Information Office",
  note: "These are the permits of the last two years.",
  examples: [
    { label: "921 Marcellus Court", district: "Arlington", lat: 32.749312, lon: -97.105484 },
    { label: "2834 Whispering Pines Way", district: "Arlington", lat: 32.698495, lon: -97.143846 },
    { label: "1439 Odette Drive", district: "Arlington", lat: 32.719739, lon: -97.176836 },
    { label: "4711 Prairie Crest Lane", district: "Arlington", lat: 32.811057, lon: -97.068612 },
  ],
};
