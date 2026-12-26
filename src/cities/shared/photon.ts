import type { City, LatLon } from "../types";

/** Photon searches the addresses of OpenStreetMap. The country has no open address list of its own. */
const PHOTON = "https://photon.komoot.io";

export type Spot = LatLon & { number?: string; street: string };

type Feature = {
  geometry: { coordinates: [number, number] };
  properties: { type?: string; name?: string; street?: string; housenumber?: string };
};

async function ask(endpoint: "api" | "reverse", params: Record<string, string>): Promise<Spot[]> {
  const response = await fetch(`${PHOTON}/${endpoint}?${new URLSearchParams({ lang: "en", ...params })}`, {
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`Address search answered ${response.status}`);
  const { features } = (await response.json()) as { features: Feature[] };
  return features.flatMap(({ geometry: { coordinates }, properties: { type, name, street, housenumber } }) => {
    const [lon, lat] = coordinates;
    if (housenumber && street) return [{ lat, lon, number: housenumber.replace(/ ?[-–] ?/g, "-"), street }];
    // Shops, stations and parks are left out.
    return type === "street" && name ? [{ lat, lon, street: name }] : [];
  });
}

export const searchStreets = (q: string, { west, south, east, north }: City["bounds"]) =>
  ask("api", { q, limit: "15", bbox: [west, south, east, north].join(",") });

/** Addresses with a house number around a point, nearest first. The radius is in meters. */
export const housesAt = ({ lat, lon }: LatLon, radius: number) =>
  ask("reverse", { lat: String(lat), lon: String(lon), radius: String(radius / 1000), layer: "house", limit: "5" });
