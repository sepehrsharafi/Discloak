import type { City } from "../types";
import { drawn, tiled } from "../united-states/photos";

const county = (year: number, maxZoom: number) =>
  drawn(year, `https://gis.hennepin.us/arcgis/rest/services/Imagery/UTM_Aerial_${year}/MapServer`, maxZoom);
const city = (year: number, service: string, maxZoom: number) =>
  tiled(year, `https://tiles.arcgis.com/tiles/afSMGVsC7QlRK1kZ/arcgis/rest/services/${service}/MapServer`, maxZoom);

export const minneapolis: City = {
  id: "minneapolis",
  name: "Minneapolis",
  country: "United States",
  timeZone: "America/Chicago",
  center: { lat: 44.9778, lon: -93.265 },
  bounds: { south: 44.89, west: -93.33, north: 45.052, east: -93.19 },
  supports: { workWindows: false, owners: false, lobbying: false },
  finishMonths: [
    { upTo: 2, months: [9, 29] },
    { upTo: 19, months: [17, 36] },
    { upTo: 99, months: [13, 27] },
    { upTo: Infinity, months: [18, 32] },
  ],
  photoYears: [
    county(1953, 18),
    county(1964, 18),
    county(2000, 18),
    county(2012, 19),
    city(2018, "msvcOrthos18W", 19),
    city(2022, "msvcOrthosW22", 20),
    city(2024, "Orthos_2024", 20),
  ],
  photoCredit: "Photos: Hennepin County, City of Minneapolis",
  dataCredit: { label: "Open Minneapolis", href: "https://opendata.minneapolismn.gov" },
  addressCredit: "Addresses: Hennepin County",
  note: "Minneapolis only publishes a permit once it is issued, so earlier proposals are missing here.",
  examples: [
    { label: "3045 Hennepin Avenue", district: "Minneapolis", lat: 44.947138, lon: -93.297614 },
    { label: "2740 1st Avenue South", district: "Minneapolis", lat: 44.952214, lon: -93.276999 },
    { label: "3022 6th Street North", district: "Minneapolis", lat: 45.011523, lon: -93.286016 },
    { label: "3120 Washburn Avenue North", district: "Minneapolis", lat: 45.013073, lon: -93.316766 },
  ],
};
