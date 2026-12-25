import { openDataPortal } from "../canada-west/soda";

export { text } from "../canada-west/soda";

export const sanFrancisco = openDataPortal("data.sfgov.org");

export const datasets = { permits: "i98e-djp9", planning: "qvu5-m3a2", addresses: "3mea-di5p" } as const;
