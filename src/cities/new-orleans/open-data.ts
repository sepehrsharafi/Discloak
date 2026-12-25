import { openDataPortal } from "../canada-west/soda";

export { text } from "../canada-west/soda";

export const newOrleans = openDataPortal("data.nola.gov");

export const datasets = { permits: "rcm3-fn58", addresses: "hfvu-md72" } as const;
