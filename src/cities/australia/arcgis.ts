import type { LatLon } from "../types";
import { boundsAround } from "@/lib/geo";

export type Feature<Attributes> = { attributes: Attributes; geometry: { x: number; y: number } };

type Answer<Attributes> = {
  features?: Feature<Attributes>[];
  exceededTransferLimit?: boolean;
  error?: { message: string };
};

/** One question to an ArcGIS layer of points, answered in latitude and longitude. */
export async function queryPoints<Attributes>(layer: string, params: Record<string, string>) {
  // Sent as a form, because the outline of a site is too long for a web address.
  const response = await fetch(`${layer}/query`, {
    method: "POST",
    body: new URLSearchParams({ returnGeometry: "true", outSR: "4326", f: "json", ...params }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`${layer} answered ${response.status}`);
  const answer = (await response.json()) as Answer<Attributes>;
  if (!answer.features) throw new Error(`${layer} answered: ${answer.error?.message ?? "nothing"}`);
  return { features: answer.features, more: answer.exceededTransferLimit === true };
}

/** The square around a point, as a filter. */
export function near(point: LatLon, radius: number) {
  const { south, west, north, east } = boundsAround(point, radius);
  return {
    geometry: [west, south, east, north].join(","),
    geometryType: "esriGeometryEnvelope",
    inSR: "4326",
  };
}

/** A quoted SQL string. */
export const quoted = (value: string) => `'${value.replaceAll("'", "''")}'`;
