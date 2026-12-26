import type { CitySource } from "../types";
import { placeAt, searchPlaces } from "./places";
import { projectSourceUrl } from "./projects";

export const source: CitySource = { projectSourceUrl, searchPlaces, placeAt };
