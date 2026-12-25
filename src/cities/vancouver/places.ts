import { askAgain, SEARCH_TIMEOUT } from "../canada-east/ask-again";
import { searchTyped } from "../canada-east/typed-address";
import { distanceBetween } from "@/lib/geo";
import type { LatLon, Place } from "../types";
import { type AddressRow, vancouverAddress } from "./addresses";
import { datasets, fetchRecords } from "./open-data";

/** The province's own address search. It finishes what someone is typing. */
const GEOCODER = "https://geocoder.api.gov.bc.ca/addresses.json";
/** A click farther than this from any address was not meant for one. */
const CLOSE_ENOUGH = 60;

type Match = {
  geometry: { coordinates: [lon: number, lat: number] };
  properties: {
    streetAddress: string;
    localityName: string;
    matchPrecision: string;
    /** What it had to overlook: "Stephens St" for "Main St" has a street type that does not match. */
    faults: { element: string; fault: string }[];
  };
};

const isAnotherStreet = ({ properties }: Match) =>
  properties.faults.some(({ element, fault }) => element === "STREET_TYPE" && fault === "notMatched");

async function findAddresses(typed: string): Promise<Place[]> {
  const params = new URLSearchParams({ addressString: typed, localities: "Vancouver", autoComplete: "true", maxResults: "10" });
  const { features } = await askAgain(async () => {
    const response = await fetch(`${GEOCODER}?${params}`, { signal: AbortSignal.timeout(SEARCH_TIMEOUT) });
    if (!response.ok) throw new Error(`Address search answered ${response.status}`);
    return (await response.json()) as { features: Match[] };
  });
  return features
    // Other matches are whole streets, or a guess for a house number that does not exist.
    .filter(({ properties }) => properties.matchPrecision === "CIVIC_NUMBER" && properties.localityName === "Vancouver")
    .filter((match) => !isAnotherStreet(match))
    .map(({ geometry, properties }) => ({
      label: vancouverAddress(properties.streetAddress),
      district: "Vancouver",
      lat: geometry.coordinates[1],
      lon: geometry.coordinates[0],
    }));
}

export const fetchPlaces = (query: string) => searchTyped(query, findAddresses);

export async function fetchPlaceAt(point: LatLon): Promise<Place | null> {
  const spot = `geom'POINT(${point.lon} ${point.lat})'`;
  const query = {
    select: "civic_number,std_street,geo_point_2d",
    where: `within_distance(geo_point_2d, ${spot}, ${CLOSE_ENOUGH}m) and std_street is not null`,
    order_by: `distance(geo_point_2d, ${spot})`,
    limit: "1",
  };
  const [nearest] = await askAgain(() => fetchRecords<AddressRow>(datasets.addresses, query));
  if (!nearest || distanceBetween(point, nearest.geo_point_2d) > CLOSE_ENOUGH) return null;
  return {
    label: vancouverAddress(`${nearest.civic_number} ${nearest.std_street}`),
    district: "Vancouver",
    lat: nearest.geo_point_2d.lat,
    lon: nearest.geo_point_2d.lon,
  };
}
