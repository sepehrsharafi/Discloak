import { distanceBetween } from "@/lib/geo";
import { askAgain, firstFound, SEARCH_TIMEOUT } from "../shared/ask-again";
import { searchTyped } from "../shared/typed-address";
import { hasTypedStreetType, properAddress, readTypedAddress, streetTypeCode } from "../canada-west/addresses";
import { addressAt, locateAddress } from "../canada-west/locator";
import { centerOf, findInLayer } from "../shared/arcgis";
import type { LatLon, Place } from "../types";
import { calgary, datasets, quoted } from "./open-data";

const CITY_MAPS = "https://gis.calgary.ca/arcgis/rest/services";
const LOCATOR = `${CITY_MAPS}/pub_Locator_Pro/CalgaryAddressLocatorLL/GeocodeServer`;
/** Every address in the city. Those of a single suite begin with "#". */
const ADDRESS_LAYER = `${CITY_MAPS}/pub_QueryService/queryExternal_cal3tm/MapServer/1`;
/** A click farther than this from any address was not meant for one. */
const CLOSE_ENOUGH = 60;

const toPlace = (address: string, { lat, lon }: LatLon): Place => ({ label: properAddress(address), district: "Calgary", lat, lon });

/** The same addresses on the open data portal, which can take ten seconds on a bad day. */
async function fetchFromPortal(where: string, limit: number) {
  type Row = { address: string; latitude: string; longitude: string };
  const query = { select: "address,latitude,longitude", where, limit };
  const rows = await calgary.fetchRows<Row>(datasets.addresses, query, SEARCH_TIMEOUT);
  return rows.map((row) => toPlace(row.address, { lat: Number(row.latitude), lon: Number(row.longitude) }));
}

async function fetchListed(where: string, limit: number) {
  const question = { where, resultRecordCount: String(limit) };
  const found = await findInLayer<{ ADDRESS: string }>(ADDRESS_LAYER, ["ADDRESS"], question, SEARCH_TIMEOUT);
  return found.flatMap(({ attributes, geometry }) => {
    const spot = centerOf(geometry);
    return spot ? [toPlace(attributes.ADDRESS, spot)] : [];
  });
}

/** Suggestions need a house number, because only real addresses are offered. */
async function findAddresses(typed: string): Promise<Place[]> {
  const { houseNumber, streets } = readTypedAddress(typed, streetTypeCode);
  if (!houseNumber || streets.length === 0) return [];
  const where = streets.map((street) => `ADDRESS LIKE ${quoted(`${houseNumber} ${street}%`)}`).join(" OR ");
  const places = await firstFound(
    () => askAgain(() => fetchListed(where, 50), () => fetchFromPortal(where, 50)),
    // The locator forgives a typing mistake in the name.
    async () =>
      (await locateAddress(LOCATOR, typed))
        .filter(({ address }) => hasTypedStreetType(typed, address))
        .map((found) => toPlace(found.address, found)),
  );
  return places.sort((a, b) => a.label.localeCompare(b.label));
}

export const searchPlaces = (query: string) => searchTyped(query, findAddresses);

export async function placeAt(point: LatLon): Promise<Place | null> {
  const nearest = await askAgain(
    async () => {
      const found = await addressAt(LOCATOR, point);
      return found && toPlace(found.address, found);
    },
    async () => {
      const nearby = await fetchFromPortal(`within_circle(point, ${point.lat}, ${point.lon}, ${CLOSE_ENOUGH})`, 200);
      return nearby.sort((a, b) => distanceBetween(point, a) - distanceBetween(point, b))[0] ?? null;
    },
  );
  return nearest && distanceBetween(point, nearest) <= CLOSE_ENOUGH ? nearest : null;
}
