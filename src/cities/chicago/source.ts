import type { CitySource } from "../types";
import { fetchLobbying } from "./lobbying";
import { fetchLinkedBuildings, fetchOwner } from "./owners";
import { placeAt, searchPlaces } from "./places";
import { projectSourceUrl } from "./projects";

export const source: CitySource = {
  projectSourceUrl,
  searchPlaces,
  placeAt,
  owner: fetchOwner,
  linkedBuildings: fetchLinkedBuildings,
  lobbying: fetchLobbying,
};
