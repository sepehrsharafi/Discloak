import { openDataPortal } from "../canada-west/soda";

export { text } from "../canada-west/soda";

export const edmonton = openDataPortal("data.edmonton.ca");

export const datasets = {
  buildingPermits: "24uj-dj8v",
  developmentPermits: "2ccn-pwtu",
  addresses: "ut27-nrpn",
} as const;
