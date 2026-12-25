import type { City } from "../types";

/** For the cities that only have the national permit register. */
export const permitsOnly =
  "Only approved permits are public here, so plans still under review are missing, and a finished building can stay listed for a while.";

export const permitCredit: City["dataCredit"] = {
  label: "SDES Sitadel, DGFiP and Base Adresse Nationale",
  href: "https://www.data.gouv.fr/datasets/liste-des-permis-de-construire-et-autres-autorisations-durbanisme",
};
