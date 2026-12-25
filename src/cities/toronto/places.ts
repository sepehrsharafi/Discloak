import type { LatLon, Place } from "../types";
import { askAgain, SEARCH_TIMEOUT } from "../canada-east/ask-again";
import { request } from "../canada-east/request";
import { searchTyped } from "../canada-east/typed-address";
import { distanceBetween } from "@/lib/geo";
import { fullAddress, matchTyped, tellingWord } from "./streets";

/** The city's own address list, as its maps use it. */
const ADDRESSES = "https://gis.toronto.ca/arcgis/rest/services/cot_geospatial27/MapServer/101/query";
/** A click farther than this from any address was not meant for one. */
const CLOSE_ENOUGH = 60;
const SUGGESTIONS = 8;
/** One entry can stand for a few numbers, such as "12-16 Main St". Hardly any is wider than this. */
const WIDEST_ENTRY = 40;

type Feature = {
  attributes: { ADDRESS_FULL: string; MUNICIPALITY_NAME: string | null };
  geometry: { x: number; y: number };
};

async function ask(params: Record<string, string>): Promise<Place[]> {
  const query = new URLSearchParams({
    f: "json", outSR: "4326", outFields: "ADDRESS_FULL,MUNICIPALITY_NAME", returnGeometry: "true", ...params,
  });
  const features = await askAgain(async () => {
    const response = await request(`${ADDRESSES}?${query}`, { timeout: SEARCH_TIMEOUT });
    // ArcGIS reports its errors with status 200.
    const answer = (await response.json()) as { features?: Feature[] };
    if (!answer.features) throw new Error("Address search could not answer");
    return answer.features;
  });
  return features.map(({ attributes, geometry }) => ({
    label: fullAddress(attributes.ADDRESS_FULL),
    district: attributes.MUNICIPALITY_NAME?.replace("former ", "") ?? "Toronto",
    lat: geometry.y,
    lon: geometry.x,
  }));
}

/** Suggestions need a house number, because only real addresses are offered. */
async function findAddresses(typed: string): Promise<Place[]> {
  const [, number, street] = typed.match(/^(\d{1,5})\S*\s+(.*\w.*)$/) ?? [];
  if (!number) return [];
  // The list has "Queen's Park" where many people type "Queens Park".
  const word = tellingWord(street).replace(/S$/, "");
  const places = await ask({
    where:
      `LO_NUM BETWEEN ${Number(number) - WIDEST_ENTRY} AND ${number} AND (LO_NUM=${number} OR HI_NUM>=${number}) ` +
      `AND UPPER(LINEAR_NAME_FULL) LIKE '%${word}%'`,
    resultRecordCount: "200",
  });
  return places
    .map((place) => ({ place, match: matchTyped(place.label, typed) }))
    .filter(({ match }) => match > 0)
    .sort((a, b) => b.match - a.match || a.place.label.length - b.place.label.length || a.place.label.localeCompare(b.place.label))
    .slice(0, SUGGESTIONS)
    .map(({ place }) => place);
}

export const fetchPlaces = (query: string) => searchTyped(query, findAddresses);

export async function fetchPlaceAt(point: LatLon): Promise<Place | null> {
  const nearby = await ask({
    where: "1=1",
    geometry: `${point.lon},${point.lat}`,
    geometryType: "esriGeometryPoint",
    inSR: "4326",
    distance: String(CLOSE_ENOUGH),
    units: "esriSRUnit_Meter",
    spatialRel: "esriSpatialRelIntersects",
  });
  const [closest] = nearby.sort((a, b) => distanceBetween(point, a) - distanceBetween(point, b));
  return closest && distanceBetween(point, closest) <= CLOSE_ENOUGH ? closest : null;
}
