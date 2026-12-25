import { openDataPortal } from "../canada-west/soda";

export { text } from "../canada-west/soda";

export const austin = openDataPortal("data.austintexas.gov");

export const datasets = {
  permits: "3syk-w9eu",
  sitePlans: "mavg-96ck",
  lobbyists: "96z6-upac",
  lobbyistEmployers: "58ix-34ma",
  lobbyingReports: "aahu-djdd",
  lobbyingClients: "7ena-g23u",
  lobbyingProperties: "ums6-jers",
  /** What a lobbyist wants from the city, called a municipal question. */
  lobbyingQuestions: "9uru-cmtw",
} as const;

export const ADDRESSES = "https://services.arcgis.com/0L95CJ0VTaxqcmED/arcgis/rest/services/LOCATION_address_points/FeatureServer/0";
