import { openDataPortal } from "../canada-west/soda";

export { text } from "../canada-west/soda";

export const losAngeles = openDataPortal("data.lacity.org");

export const datasets = {
  permits: "gwh9-jnip",
  addresses: "4ca8-mxuh",
  lobbyingProjects: "4xuf-944h",
  lobbyingPayments: "h6ky-vznd",
} as const;
