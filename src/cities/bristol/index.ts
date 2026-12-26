import type { City } from "../types";
import { postcodeCredit } from "../united-kingdom/credit";
import { bounds } from "./borders";

export const bristol: City = {
  id: "bristol",
  name: "Bristol",
  country: "United Kingdom",
  timeZone: "Europe/London",
  osmBorder: "City of Bristol",
  center: { lat: 51.4545, lon: -2.5879 },
  bounds,
  planningOnly: true,
  supports: { owners: false, lobbying: false },
  // No aerial photos of Bristol are both openly licensed and served as map tiles.
  photoYears: [],
  dataCredit: {
    label: "Bristol City Council, Open Government Licence v3.0",
    href: "https://www.arcgis.com/home/item.html?id=3d58faee1240476380d30b8276142f86",
  },
  addressCredit: postcodeCredit,
  note: "These are planning applications, not building permits, and the council does not publish when building starts.",
  examples: [
    { label: "10 Eugene Street", district: "Bristol", lat: 51.459856, lon: -2.578423 },
    { label: "98 East Street", district: "Bristol", lat: 51.441752, lon: -2.598242 },
    { label: "38 Albert Road", district: "Bristol", lat: 51.446362, lon: -2.576442 },
    { label: "43 Cotham Hill", district: "Bristol", lat: 51.463459, lon: -2.607741 },
  ],
};
