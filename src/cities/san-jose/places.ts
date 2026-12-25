import { boundsAround } from "@/lib/geo";
import { quoted } from "../united-kingdom/arcgis";
import { CLOSE_ENOUGH, placesFrom } from "../united-states/places";
import { findParcels } from "./parcels";

/** The address is one text, with or without a direction in front of the street. */
const spellings = (houseNumber: number, name: string) =>
  ["", "_ "].map((direction) => `Situs_Address_Full LIKE ${quoted(`${houseNumber} ${direction}${name}%SAN JOSE%`)}`);

export const { fetchPlaces, fetchPlaceAt } = placesFrom({
  city: "San Jose",
  find: ({ houseNumber, names }) => findParcels({ where: names.flatMap((name) => spellings(houseNumber, name)).join(" OR ") }),
  around: (point) => {
    const { west, south, east, north } = boundsAround(point, CLOSE_ENOUGH);
    return findParcels({
      where: "1=1",
      geometry: [west, south, east, north].join(","),
      geometryType: "esriGeometryEnvelope",
      inSR: "4326",
    });
  },
});
