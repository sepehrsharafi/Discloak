import type { CitySource } from "../types";
import { placesInLayer } from "../united-states/address-layer";
import { addressLayers } from "../united-states/address-layers";
import { fetchLobbying } from "./lobbying";
import { projectSourceUrl } from "./projects";

export const source: CitySource = { projectSourceUrl, ...placesInLayer(addressLayers.austin), lobbying: ({ address }) => fetchLobbying(address) };
