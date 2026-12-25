import type { City } from "../types";
import { marseillePhotos, photoCredit } from "../france/photos";
import { permitCredit, permitsOnly } from "../france/wording";

export const marseille: City = {
  id: "marseille",
  name: "Marseille",
  country: "France",
  timeZone: "Europe/Paris",
  center: { lat: 43.2965, lon: 5.3698 },
  bounds: { south: 43.169, west: 5.228, north: 43.392, east: 5.533 },
  supports: { workWindows: false, owners: true, lobbying: false },
  finishMonths: [
    { upTo: 2, months: [16, 36] },
    { upTo: 19, months: [32, 76] },
    { upTo: 99, months: [38, 62] },
    { upTo: Infinity, months: [42, 71] },
  ],
  photoYears: marseillePhotos,
  photoCredit,
  dataCredit: permitCredit,
  note: permitsOnly,
  examples: [
    { label: "91 Avenue des Olives", district: "13e arrondissement", lat: 43.32771, lon: 5.435806, lotId: "132138840B0049" },
    { label: "174 Avenue des Caillols", district: "12e arrondissement", lat: 43.303116, lon: 5.438613, lotId: "132128720K0137" },
    { label: "30 Rue d'Orient", district: "10e arrondissement", lat: 43.287006, lon: 5.406018, lotId: "132108600I0073" },
    { label: "99 Rue de Lyon", district: "15e arrondissement", lat: 43.327957, lon: 5.365713, lotId: "132159010A0135" },
  ],
};
