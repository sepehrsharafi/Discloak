import { openDataPortal } from "../shared/socrata";

export { quoted } from "../shared/sql";

export const edmonton = openDataPortal("data.edmonton.ca");

export const datasets = {
  buildingPermits: "24uj-dj8v",
  developmentPermits: "2ccn-pwtu",
  addresses: "ut27-nrpn",
} as const;
