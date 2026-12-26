import type { LatLon, Place } from "../types";
import { distanceBetween } from "@/lib/geo";
import { isWanted, readAddressQuery } from "./address-query";
import { districtName, isLotId, type Commune } from "./communes";
import { DOORSTEP, parcelAt, type Parcel } from "./parcels";
import type { Geometry } from "../shared/shapes";
import { addressLine, isNamedStreet, parseHouseNumber } from "./streets";

/** The national address base and the land registry, both answered by the mapping agency IGN. */
const GEOCODER = "https://data.geopf.fr/geocodage";
const LAND_REGISTRY = "https://data.geopf.fr/wfs/ows";

/** A click farther than this from any address was not meant for one. */
const CLOSE_ENOUGH = 60;
const SUGGESTIONS = 6;
/** The first answers are often from the neighbors of a big building, or from a street with a similar name. */
const ANSWERS = 20;

type Feature = {
  geometry: { coordinates: [number, number] };
  properties: { housenumber?: string; street?: string; citycode: string };
};
type Spot = LatLon & Pick<Place, "label" | "district">;

async function getJson<Answer>(url: string, params: Record<string, string>) {
  const response = await fetch(`${url}?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`${new URL(url).pathname} answered ${response.status}`);
  return (await response.json()) as Answer;
}

/** Leaves out streets without a number and everything outside the city. */
export function toSpot(commune: Commune, { geometry, properties }: Feature): Spot[] {
  const number = parseHouseNumber(properties.housenumber ?? "");
  const district = districtName(commune, properties.citycode);
  if (!number || !properties.street || !isNamedStreet(properties.street) || !district) return [];
  const [lon, lat] = geometry.coordinates;
  return [{ label: addressLine(number, properties.street), district, lat, lon }];
}

async function askGeocoder(commune: Commune, endpoint: "search" | "reverse", params: Record<string, string>) {
  const { features } = await getJson<{ features: Feature[] }>(`${GEOCODER}/${endpoint}`, {
    ...params,
    index: "address",
    type: "housenumber",
  });
  return features.flatMap((feature) => toSpot(commune, feature));
}

/** The parcels around some points, in one call. */
export async function fetchParcels(points: LatLon[]): Promise<Parcel[]> {
  if (points.length === 0) return [];
  const { features } = await getJson<{ features: { geometry: Geometry; properties: { idu: string } }[] }>(LAND_REGISTRY, {
    SERVICE: "WFS",
    VERSION: "2.0.0",
    REQUEST: "GetFeature",
    OUTPUTFORMAT: "application/json",
    TYPENAMES: "CADASTRALPARCELS.PARCELLAIRE_EXPRESS:parcelle",
    COUNT: "500",
    CQL_FILTER: points
      .map(({ lat, lon }) => `DWITHIN(geom,SRID=4326;POINT(${lon} ${lat}),${DOORSTEP},meters)`)
      .join(" OR "),
  });
  return features.map(({ geometry, properties }) => ({ id: properties.idu, shape: geometry }));
}

const withLot = (commune: Commune, spot: Spot, parcels: Parcel[]): Place => {
  const lotId = parcelAt(parcels, spot)?.id;
  return lotId && isLotId(commune, lotId) ? { ...spot, lotId } : spot;
};

/** Address suggestions while someone types. */
export async function searchPlaces(commune: Commune, query: string): Promise<Place[]> {
  const wanted = readAddressQuery(commune, query);
  // The geocoder refuses anything shorter, or starting with a sign.
  if (!wanted || !/^[a-z\d].{2}/.test(wanted.text)) return [];
  const ask = async (q: string) => {
    const spots = await askGeocoder(commune, "search", { q, citycode: commune.code, autocomplete: "1", limit: String(ANSWERS) });
    return spots.filter(({ label }) => isWanted(wanted.text, label));
  };
  let spots = await ask(wanted.text);
  // It only completes words of three letters and more, so "124 Avenue Jean Ja" would find nothing.
  const withoutLastWord = wanted.text.replace(/ \S{1,2}$/, "");
  if (spots.length === 0 && withoutLastWord.includes(" ") && withoutLastWord !== wanted.text) spots = await ask(withoutLastWord);
  // Some streets run through two arrondissements, so another one than was typed is still worth showing.
  const inDistrict = spots.filter(({ district }) => wanted.district && district === districtName(commune, wanted.district));
  const best = (inDistrict.length > 0 ? inDistrict : spots).slice(0, SUGGESTIONS);
  const parcels = await fetchParcels(best);
  return best.map((spot) => withLot(commune, spot, parcels));
}

/**
 * The address for a click, from the places around it, closest first. One on
 * the clicked parcel goes before a closer one next door. Stations and operas
 * often have no address at all: then the closest one still says where this is,
 * but not who owns it.
 */
export function placeOnParcel(places: Place[], clicked: string | undefined): Place {
  const own = places.find((place) => place.lotId === clicked);
  return own ?? (clicked ? { ...places[0], lotId: undefined } : places[0]);
}

export async function placeAt(commune: Commune, point: LatLon): Promise<Place | null> {
  const nearby = await askGeocoder(commune, "reverse", { lat: String(point.lat), lon: String(point.lon), limit: String(ANSWERS) });
  const spots = nearby.filter((spot) => distanceBetween(point, spot) <= CLOSE_ENOUGH);
  if (spots.length === 0) return null;
  const parcels = await fetchParcels([point, ...spots]);
  return placeOnParcel(spots.map((spot) => withLot(commune, spot, parcels)), parcelAt(parcels, point)?.id);
}
