import { frenchLookups } from "../france/lookups";
import type { CitySource } from "../types";
import { projectSourceUrl } from "./projects";

export const source: CitySource = { projectSourceUrl, ...frenchLookups("marseille") };
