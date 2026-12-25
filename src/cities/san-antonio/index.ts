import type { City } from "../types";

export const sanAntonio: City = {
  id: "san-antonio",
  name: "San Antonio",
  country: "United States",
  timeZone: "America/Chicago",
  center: { lat: 29.4252, lon: -98.4946 },
  bounds: { south: 29.18, west: -98.81, north: 29.76, east: -98.22 },
  supports: { workWindows: false, owners: false, lobbying: false },
  // The state's old photos take half a minute to appear.
  photoYears: [],
  dataCredit: { label: "Open Data SA, City of San Antonio", href: "https://data.sanantonio.gov" },
  note: "San Antonio does not say when a building is finished, so a few may be done already.",
  examples: [
    { label: "611 San Pedro Avenue", district: "San Antonio", lat: 29.439134, lon: -98.498681 },
    { label: "230 Devine Street", district: "San Antonio", lat: 29.410845, lon: -98.485313 },
    { label: "1210 East Elmira Street", district: "San Antonio", lat: 29.442681, lon: -98.482258 },
    { label: "107 South Pine Street", district: "San Antonio", lat: 29.419349, lon: -98.4705 },
  ],
};
