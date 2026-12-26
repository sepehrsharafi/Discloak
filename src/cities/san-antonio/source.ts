import type { CitySource } from "../types";
import { placesInLayer } from "../united-states/address-layer";
import { addressLayers } from "../united-states/address-layers";
import { projectSourceUrl } from "./projects";

export const source: CitySource = { projectSourceUrl, ...placesInLayer(addressLayers["san-antonio"]) };
