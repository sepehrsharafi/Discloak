import { openDataPortal } from "../shared/socrata";

export { quoted } from "../shared/sql";

export const losAngeles = openDataPortal("data.lacity.org");

export const datasets = {
  permits: "gwh9-jnip",
  addresses: "4ca8-mxuh",
  lobbyingProjects: "4xuf-944h",
  lobbyingPayments: "h6ky-vznd",
} as const;
