import { distanceBetween } from "@/lib/geo";
import { askAgain } from "../canada-east/ask-again";
import { searchTyped } from "../canada-east/typed-address";
import type { LatLon, Place } from "../types";
import { fitsTyped, properAddress, readTypedAddress, type TypedAddress, withoutCity } from "./addresses";

/** A click farther than this from any address was not meant for one. */
export const CLOSE_ENOUGH = 60;

/** An address as a city's list has it. */
export type Listed = LatLon & {
  number: string | number;
  /** With its direction and type: "S GRAND AVE". */
  street: string;
  district?: string;
  lotId?: string;
};

type AddressList = {
  city: string;
  find(typed: TypedAddress): Promise<Listed[]>;
  /** Everything within about `CLOSE_ENOUGH` meters. */
  around(point: LatLon): Promise<Listed[]>;
};

/** Search and clicks for a city that shares a list of its addresses. */
export function placesFrom({ city, find, around }: AddressList) {
  const toPlace = ({ number, street, district, lotId, lat, lon }: Listed): Place => ({
    label: properAddress(number, street),
    district: district || city,
    lat,
    lon,
    lotId: lotId || undefined,
  });

  async function findAddresses(typed: string) {
    const address = readTypedAddress(typed);
    // Only real addresses are offered, so it takes a house number.
    if (!address) return [];
    const places = (await askAgain(() => find(address))).map(toPlace);
    return places
      .filter(({ label }) => fitsTyped(typed, label))
      .sort((a, b) => a.label.length - b.label.length || a.label.localeCompare(b.label));
  }

  async function fetchPlaceAt(point: LatLon): Promise<Place | null> {
    const listed = await askAgain(() => around(point));
    const [nearest] = listed.toSorted((a, b) => distanceBetween(point, a) - distanceBetween(point, b));
    return nearest && distanceBetween(point, nearest) <= CLOSE_ENOUGH ? toPlace(nearest) : null;
  }

  return { fetchPlaces: (query: string) => searchTyped(withoutCity(query), findAddresses), fetchPlaceAt };
}
