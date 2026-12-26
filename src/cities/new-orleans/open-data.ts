import { openDataPortal } from "../shared/socrata";

export { quoted } from "../shared/sql";

export const newOrleans = openDataPortal("data.nola.gov");

export const datasets = { permits: "rcm3-fn58", addresses: "hfvu-md72" } as const;
