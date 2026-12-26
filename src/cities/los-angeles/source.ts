import type { CitySource } from "../types";
import { fetchLobbying } from "./lobbying";
import { placeAt, searchPlaces } from "./places";
import { projectSourceUrl } from "./projects";

export const source: CitySource = { projectSourceUrl, searchPlaces, placeAt, lobbying: ({ address }) => fetchLobbying(address) };
