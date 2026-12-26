import { openDataPortal } from "../shared/socrata";

export { quoted } from "../shared/sql";

export const sanFrancisco = openDataPortal("data.sfgov.org");

export const datasets = { permits: "i98e-djp9", planning: "qvu5-m3a2", addresses: "3mea-di5p" } as const;
