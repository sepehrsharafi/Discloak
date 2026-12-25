import { boundsAround, distanceBetween } from "@/lib/geo";
import { askAgain, firstFound, SEARCH_TIMEOUT } from "../canada-east/ask-again";
import { searchTyped } from "../canada-east/typed-address";
import { hasTypedStreetType, properAddress, readTypedAddress } from "../canada-west/addresses";
import { addressAt, locateAddress } from "../canada-west/locator";
import type { LatLon, Place } from "../types";
import { officialStreet } from "./addresses";
import { datasets, edmonton, text } from "./open-data";

const LOCATOR = "https://gis.edmonton.ca/site1/rest/services/Geocoder/CoE_Address_Locator/GeocodeServer";
/** A click farther than this from any address was not meant for one. */
const CLOSE_ENOUGH = 60;
/** The locator answers in a third of a second, so there is little to gain from waiting longer for the list. */
const LIST_PATIENCE = 600;

const toPlace = (address: string, { lat, lon }: LatLon): Place => ({ label: properAddress(address), district: "Edmonton", lat, lon });

/** The city's address list. It has a row per suite, so rows of one address are put together. */
async function fetchListed(where: string, limit: number): Promise<Place[]> {
  type Row = { house_number: string; street_name: string; lat: string; lon: string };
  const query = {
    select: "house_number,street_name,avg(latitude) as lat,avg(longitude) as lon",
    where: `house_number is not null and (${where})`,
    group: "house_number,street_name",
    order: "street_name,house_number",
    limit,
  };
  const rows = await edmonton.fetchRows<Row>(datasets.addresses, query, SEARCH_TIMEOUT);
  return rows.map((row) => toPlace(`${row.house_number} ${row.street_name}`, { lat: Number(row.lat), lon: Number(row.lon) }));
}

/** Suggestions need a house number, because only real addresses are offered. */
async function findAddresses(typed: string): Promise<Place[]> {
  const address = officialStreet(typed);
  const { houseNumber, streets } = readTypedAddress(address, (fullName) => fullName);
  if (!houseNumber || streets.length === 0) return [];
  const onStreet = streets.map((street) => `street_name like ${text(`${street}%`)}`).join(" or ");
  return firstFound(
    () => fetchListed(`house_number=${text(houseNumber)} and (${onStreet})`, 8),
    // The list misses some large sites, mostly downtown, and can take ten seconds on a bad day.
    async () =>
      (await locateAddress(LOCATOR, address))
        .filter((found) => hasTypedStreetType(address, found.address))
        .map((found) => toPlace(found.address, found)),
    LIST_PATIENCE,
  );
}

export const fetchPlaces = (query: string) => searchTyped(query, findAddresses);

export async function fetchPlaceAt(point: LatLon): Promise<Place | null> {
  const nearest = await askAgain(
    async () => {
      const found = await addressAt(LOCATOR, point);
      return found && toPlace(found.address, found);
    },
    async () => {
      const { south, west, north, east } = boundsAround(point, CLOSE_ENOUGH);
      const box = `latitude between ${south} and ${north} and longitude between ${west} and ${east}`;
      const nearby = await fetchListed(box, 200);
      return nearby.sort((a, b) => distanceBetween(point, a) - distanceBetween(point, b))[0] ?? null;
    },
  );
  return nearest && distanceBetween(point, nearest) <= CLOSE_ENOUGH ? nearest : null;
}
