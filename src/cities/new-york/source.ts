import type { CitySource } from "../types";
import { fetchLinkedBuildings } from "./linked-buildings";
import { fetchLobbying } from "./lobbying";
import { lotIdFromNumber } from "./lots";
import { fetchOwner } from "./owners";
import { placeAt, searchPlaces } from "./places";
import { projectSourceUrl } from "./projects";

export const source: CitySource = {
  projectSourceUrl,
  searchPlaces,
  placeAt,
  owner: async (lotId) => (lotIdFromNumber(lotId) ? fetchOwner(lotId) : null),
  linkedBuildings: async (lotId) => (lotIdFromNumber(lotId) ? fetchLinkedBuildings(lotId) : null),
  lobbying: async ({ lotId, address }) => (lotId && lotIdFromNumber(lotId) ? fetchLobbying({ lotId, address }) : []),
};
