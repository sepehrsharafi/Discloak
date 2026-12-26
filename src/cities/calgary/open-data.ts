import { openDataPortal } from "../shared/socrata";

export { quoted } from "../shared/sql";

export const calgary = openDataPortal("data.calgary.ca");

export const datasets = {
  buildingPermits: "c2es-76ed",
  developmentPermits: "6933-unw5",
  addresses: "9zvu-p8uz",
} as const;
