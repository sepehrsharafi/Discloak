import { near, quoted } from "../shared/arcgis";
import { CLOSE_ENOUGH, placesFrom } from "../united-states/places";
import { findParcels } from "./parcels";

/** The address is one text, with or without a direction in front of the street. */
const spellings = (houseNumber: number, name: string) =>
  ["", "_ "].map((direction) => `Situs_Address_Full LIKE ${quoted(`${houseNumber} ${direction}${name}%SAN JOSE%`)}`);

export const { searchPlaces, placeAt } = placesFrom({
  city: "San Jose",
  find: ({ houseNumber, names }) => findParcels({ where: names.flatMap((name) => spellings(houseNumber, name)).join(" OR ") }),
  around: (point) => findParcels({ where: "1=1", ...near(point, CLOSE_ENOUGH) }),
});
