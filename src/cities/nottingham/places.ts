import { addressesIn } from "../united-kingdom/council-addresses";
import { placeFinder } from "../united-kingdom/places";
import { bounds, districtOf } from "./borders";
import { APPLICATIONS } from "./projects";

export const { fetchPlaces, fetchPlaceAt } = placeFinder({
  bounds,
  districtOf,
  records: addressesIn(APPLICATIONS, "LocationText"),
});
