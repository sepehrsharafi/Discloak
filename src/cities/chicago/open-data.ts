import { openDataPortal } from "../canada-west/soda";

export { text } from "../canada-west/soda";

export const chicago = openDataPortal("data.cityofchicago.org");
/** Addresses and land records are kept by the county. */
export const cookCounty = openDataPortal("datacatalog.cookcountyil.gov");

export const datasets = {
  permits: "ydr8-5enu",
  lobbyingActivities: "pahz-egmi",
  lobbyingPayments: "dw2f-w78u",
  /** Who worked for whom, by year. */
  lobbyists: "2eqz-3nvz",
  communityAreas: "igwz-8jzy",
  addresses: "78yw-iddh",
  parcels: "3723-97qp",
  parcelSpots: "pabr-t5kh",
} as const;
