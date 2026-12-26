import type { City } from "../types";
import { postcodeCredit } from "../united-kingdom/credit";
import { bounds } from "./borders";

export const london: City = {
  id: "london",
  name: "London",
  country: "United Kingdom",
  timeZone: "Europe/London",
  osmBorder: "Greater London",
  center: { lat: 51.5074, lon: -0.1278 },
  bounds,
  planningOnly: true,
  supports: { owners: false, lobbying: false },
  // From 12,700 new buildings approved in 2010 to 2019 and finished since, counted from the approval.
  finishMonths: [
    { upTo: 2, months: [16, 39] },
    { upTo: 9, months: [19, 41] },
    { upTo: 49, months: [22, 44] },
    { upTo: 99, months: [26, 48] },
    { upTo: 199, months: [30, 53] },
    { upTo: Infinity, months: [38, 67] },
  ],
  // No aerial photos of London are both openly licensed and served as map tiles.
  photoYears: [],
  dataCredit: {
    label: "Planning London Datahub, Greater London Authority",
    href: "https://planninglondondatahub.london.gov.uk",
  },
  addressCredit: postcodeCredit,
  note: "These are planning applications, not building permits, and the Greater London Authority cannot warrant the quality or accuracy of the data.",
  examples: [
    { label: "114 Broadway", district: "Ealing", lat: 51.510022, lon: -0.325911 },
    { label: "65 Crutched Friars", district: "City of London", lat: 51.512266, lon: -0.077202 },
    { label: "221 Rye Lane", district: "Southwark", lat: 51.46734, lon: -0.066222 },
    { label: "249 Garratt Lane", district: "Wandsworth", lat: 51.448342, lon: -0.188834 },
  ],
};
