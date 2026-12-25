import * as lasVegas from "../las-vegas/places";
import * as newOrleans from "../new-orleans/places";
import * as sanJose from "../san-jose/places";
import { type AddressLayer, placesInLayer } from "./address-layer";
import { addressLayers } from "./address-layers";

type LayerId = keyof typeof addressLayers;

const inLayers = Object.fromEntries(
  Object.entries<AddressLayer>(addressLayers).map(([id, source]) => [id, placesInLayer(source)]),
) as Record<LayerId, ReturnType<typeof placesInLayer>>;

/** Search and clicks for every city that works the same way. */
export const places = { ...inLayers, "las-vegas": lasVegas, "new-orleans": newOrleans, "san-jose": sanJose };
