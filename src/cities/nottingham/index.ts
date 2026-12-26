import type { City } from "../types";
import { postcodeCredit } from "../united-kingdom/credit";
import { bounds } from "./borders";

export const nottingham: City = {
  id: "nottingham",
  name: "Nottingham",
  country: "United Kingdom",
  timeZone: "Europe/London",
  osmBorder: "City of Nottingham|Nottingham",
  center: { lat: 52.9536, lon: -1.1505 },
  bounds,
  planningOnly: true,
  supports: { owners: false, lobbying: false },
  // No aerial photos of Nottingham are both openly licensed and served as map tiles.
  photoYears: [],
  dataCredit: {
    label: "Nottingham City Council, Open Government Licence v3.0. Contains OS data © Crown copyright and database right",
    href: "https://www.arcgis.com/home/item.html?id=a5d0258d12be4148a8d252a02a86aa8d",
  },
  addressCredit: postcodeCredit,
  note: "These are planning applications, not building permits, and the council does not publish when building starts.",
  examples: [
    { label: "23 Mapperley Rise", district: "Nottingham", lat: 52.980427, lon: -1.134164 },
    { label: "25 Handel Street", district: "Nottingham", lat: 52.955452, lon: -1.136149 },
    { label: "50 Main Street", district: "Nottingham", lat: 53.001349, lon: -1.196212 },
    { label: "3 Pelham Road", district: "Nottingham", lat: 52.970661, lon: -1.15759 },
  ],
};
