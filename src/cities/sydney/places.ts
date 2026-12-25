import type { LatLon, Place } from "../types";
import { formatAddress, properCase, readTypedAddress } from "../australia/addresses";
import { type Feature, near, queryPoints, quoted } from "../australia/arcgis";
import { distanceBetween } from "@/lib/geo";
import { sydney } from ".";

/** The state's own address list, as its SIX Maps uses it. */
const ADDRESSES = "https://maps.six.nsw.gov.au/arcgis/rest/services/sixmaps/PropertyAddress/MapServer/2";
/** A click farther than this from any address was not meant for one. */
const CLOSE_ENOUGH = 60;
const SUGGESTIONS = 8;

/** Inside the bounds, but their filings are not covered. */
const OTHER_COUNCILS = ["BLUE MOUNTAINS", "CENTRAL COAST", "HAWKESBURY", "WOLLONDILLY", "WOLLONGONG"];

const FIELDS = {
  line: "AddressPoint.address",
  houseNumber: "AddressPoint.housenumber",
  road: "addressstring.roadname",
  roadType: "addressstring.roadtype",
  roadSuffix: "addressstring.roadsuffix",
  suburb: "addressstring.suburbname",
  council: "addressstring.council",
} as const;

type Address = Record<(typeof FIELDS)[keyof typeof FIELDS], string | null>;

function toPlaces(features: Feature<Address>[]): Place[] {
  const { south, west, north, east } = sydney.bounds;
  return features.flatMap(({ attributes, geometry: { x: lon, y: lat } }) => {
    const { [FIELDS.line]: line, [FIELDS.houseNumber]: houseNumber, [FIELDS.suburb]: suburb } = attributes;
    const street = [FIELDS.road, FIELDS.roadType, FIELDS.roadSuffix].map((field) => attributes[field]).filter(Boolean).join(" ");
    const isInside =
      lat >= south && lat <= north && lon >= west && lon <= east && !OTHER_COUNCILS.includes(attributes[FIELDS.council] ?? "");
    // Flats share the address of their building: "5/12 Smith Street".
    if (!houseNumber || !street || !suburb || line?.includes("/") || !isInside) return [];
    return [{ label: formatAddress(houseNumber, street), district: properCase(suburb), lat, lon }];
  });
}

const nearestFirst = (point: LatLon) => (a: Place, b: Place) => distanceBetween(point, a) - distanceBetween(point, b);

const uniquePlaces = (places: Place[]) => [
  ...new Map(places.map((place) => [`${place.label}, ${place.district}`, place])).values(),
];

const startingWith = (start: string) =>
  queryPoints<Address>(ADDRESSES, {
    where: `${FIELDS.line} like ${quoted(start)}`,
    outFields: Object.values(FIELDS).join(","),
  });

export async function fetchPlaces(query: string): Promise<Place[]> {
  const typed = readTypedAddress(query);
  if (!typed) return [];
  const { houseNumber, street } = typed;
  // Number 43 can be listed as 43-45, and the other way around. One question
  // for both takes the state half a minute, two take half a second.
  const [first, isRange] = houseNumber.split("-");
  const answers = await Promise.all([
    startingWith(`${houseNumber} ${street}%`),
    startingWith(isRange ? `${first} ${street}%` : `${first}-%${street}%`),
  ]);
  // The same street name comes back in many suburbs. The central ones are the busiest.
  return uniquePlaces(answers.flatMap(({ features }) => toPlaces(features)))
    .sort(nearestFirst(sydney.center))
    .slice(0, SUGGESTIONS);
}

export async function fetchPlaceAt(point: LatLon): Promise<Place | null> {
  const { features } = await queryPoints<Address>(ADDRESSES, {
    where: "1=1",
    outFields: Object.values(FIELDS).join(","),
    ...near(point, CLOSE_ENOUGH),
  });
  const [closest] = toPlaces(features).sort(nearestFirst(point));
  return closest && distanceBetween(point, closest) <= CLOSE_ENOUGH ? closest : null;
}
