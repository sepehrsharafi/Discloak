import { askAgain, SEARCH_TIMEOUT } from "../canada-east/ask-again";
import type { LatLon } from "../types";

/** Calgary and Edmonton run ArcGIS servers with their addresses, which answer quicker than their data portals. */

/** Out of 100. Below this the locator guesses. */
const GOOD_MATCH = 90;

type Point = { x: number; y: number };
type Found = LatLon & { address: string };

/** "9135 Valleyview Drive NW, Edmonton" without the city. */
const toFound = (address: string, { x, y }: Point): Found => ({ address: address.split(",")[0], lat: y, lon: x });

async function ask<Answer>(url: string, params: Record<string, string>): Promise<Answer> {
  const query = new URLSearchParams({ f: "json", outSR: "4326", ...params });
  const response = await fetch(`${url}?${query}`, { signal: AbortSignal.timeout(SEARCH_TIMEOUT) });
  if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}`);
  return response.json();
}

/** ArcGIS reports its errors with status 200. */
type Problem = { error?: { message: string; details?: string[] } };
const failed = ({ error }: Problem) => new Error(`Address search failed: ${error?.message}`);

/** Knows every address, but only complete ones, so it is no help while someone is still typing the street. */
export async function locateAddress(locator: string, query: string, goodMatch = GOOD_MATCH): Promise<Found[]> {
  type Answer = Problem & { candidates?: { address: string; score: number; location: Point }[] };
  const candidates = await askAgain(async () => {
    const answer = await ask<Answer>(`${locator}/findAddressCandidates`, { SingleLine: query, maxLocations: "5" });
    if (!answer.candidates) throw failed(answer);
    return answer.candidates;
  });
  return candidates
    // Without a house number it is a whole street or a crossing.
    .filter(({ address, score }) => score >= goodMatch && /^\d+[A-Z]? \S+ /i.test(address))
    .map(({ address, location }) => toFound(address, location));
}

/** For whole lists. Whatever the locator does not know for sure is missing from the answer. */
export async function locateAll(locator: string, addresses: string[], { atOnce = 500, timeout = 60_000 } = {}) {
  type Answer = Problem & { locations?: { score: number; location?: Point; attributes: { ResultID: number } }[] };
  const wanted = [...new Set(addresses)];
  const spots = new Map<string, LatLon>();
  for (let start = 0; start < wanted.length; start += atOnce) {
    const records = wanted.slice(start, start + atOnce).map((Address, index) => ({ attributes: { OBJECTID: start + index, Address } }));
    const response = await fetch(`${locator}/geocodeAddresses`, {
      method: "POST",
      body: new URLSearchParams({ f: "json", outSR: "4326", addresses: JSON.stringify({ records }) }),
      signal: AbortSignal.timeout(timeout),
    });
    if (!response.ok) throw new Error(`${new URL(locator).host} answered ${response.status}`);
    const answer = (await response.json()) as Answer;
    if (!answer.locations) throw failed(answer);
    for (const { score, location, attributes } of answer.locations) {
      if (location && score >= GOOD_MATCH) spots.set(wanted[attributes.ResultID], { lat: location.y, lon: location.x });
    }
  }
  return spots;
}

/** The address closest to a point, or null when there is none around. */
export async function addressAt(locator: string, { lat, lon }: LatLon): Promise<Found | null> {
  type Answer = Problem & { address?: { Match_addr: string }; location?: Point };
  const answer = await ask<Answer>(`${locator}/reverseGeocode`, {
    location: JSON.stringify({ x: lon, y: lat, spatialReference: { wkid: 4326 } }),
    featureTypes: "PointAddress",
  });
  if (answer.address && answer.location) return toFound(answer.address.Match_addr, answer.location);
  if (answer.error?.details?.some((detail) => detail.startsWith("Unable to find address"))) return null;
  throw failed(answer);
}

/** The entries of a layer of addresses that match. */
export async function fetchFromLayer<Attributes>(layer: string, where: string, fields: string, limit: number) {
  type Answer = Problem & { features?: { attributes: Attributes; geometry: Point }[] };
  const answer = await ask<Answer>(`${layer}/query`, { where, outFields: fields, resultRecordCount: String(limit) });
  if (!answer.features) throw failed(answer);
  return answer.features.map(({ attributes, geometry }) => ({ ...attributes, lat: geometry.y, lon: geometry.x }));
}
