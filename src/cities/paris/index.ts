import type { City } from "../types";
import { parisPhotos, photoCredit } from "../france/photos";

export const paris: City = {
  id: "paris",
  name: "Paris",
  country: "France",
  timeZone: "Europe/Paris",
  center: { lat: 48.8566, lon: 2.3522 },
  bounds: { south: 48.815, west: 2.224, north: 48.903, east: 2.47 },
  supports: { workWindows: false, owners: true, lobbying: false },
  photoYears: parisPhotos,
  photoCredit,
  dataCredit: {
    label: "Ville de Paris (ODbL), SDES Sitadel, DGFiP and Base Adresse Nationale",
    href: "https://opendata.paris.fr/explore/dataset/autorisations-durbanisme-h/information/",
  },
  note: "A finished building can stay on this list for a while, because the end of the works is often not reported.",
  examples: [
    { label: "61 Rue du Charolais", district: "12e arrondissement", lat: 48.842782, lon: 2.383355, lotId: "75112000CZ0041" },
    { label: "50 Rue Louis Lumière", district: "20e arrondissement", lat: 48.860562, lon: 2.411405, lotId: "75120000DH0018" },
    { label: "7 Rue de la Croix Moreau", district: "18e arrondissement", lat: 48.895788, lon: 2.363597, lotId: "75118000CV0036" },
    { label: "25 Rue du Docteur Roux", district: "15e arrondissement", lat: 48.840346, lon: 2.310814, lotId: "75115000CJ0001" },
  ],
};
