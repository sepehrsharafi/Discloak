import type { City } from "../types";
import { lyonPhotos, photoCredit } from "../france/photos";
import { permitCredit, permitsOnly } from "../france/wording";

export const lyon: City = {
  id: "lyon",
  name: "Lyon",
  country: "France",
  timeZone: "Europe/Paris",
  center: { lat: 45.7579, lon: 4.8353 },
  bounds: { south: 45.707, west: 4.771, north: 45.809, east: 4.9 },
  supports: { workWindows: false, owners: true, lobbying: false },
  finishMonths: [
    { upTo: 2, months: [17, 34] },
    { upTo: 19, months: [27, 49] },
    { upTo: 99, months: [31, 49] },
    { upTo: Infinity, months: [31, 45] },
  ],
  photoYears: lyonPhotos,
  photoCredit,
  dataCredit: permitCredit,
  note: permitsOnly,
  examples: [
    { label: "11 Rue Joseph Chapelle", district: "8e arrondissement", lat: 45.735815, lon: 4.867718, lotId: "69388000BI0253" },
    { label: "124 Avenue Jean Jaurès", district: "7e arrondissement", lat: 45.741935, lon: 4.839745, lotId: "69387000BN0203" },
    { label: "16 Rue de la Viabert", district: "6e arrondissement", lat: 45.766275, lon: 4.86389, lotId: "69386000AY0095" },
    { label: "30 bis Avenue Joannès Masset", district: "9e arrondissement", lat: 45.768835, lon: 4.800898, lotId: "69389000BV0051" },
  ],
};
