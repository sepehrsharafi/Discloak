import { type Bounds, boundsAround } from "@/lib/geo";
import { inBatches, inTurns } from "@/lib/in-turns";
import type { LatLon } from "../types";
import { patiently } from "./request";

export { quoted } from "./sql";

/** Every server that we ask allows at least this many rows in one answer. */
const PAGE_SIZE = 1000;
/** More would make the address of the question too long. */
const IDS_AT_ONCE = 140;

type Query = {
  where: string;
  outFields: readonly string[];
  /** Shapes come as rings of [lon, lat] points. */
  shapes?: boolean;
  /** The column that numbers the rows, where it has another name than usual. */
  rowId?: string;
  /** Anything else the server understands, such as an area. */
  also?: Record<string, string>;
};

export type Shape = { rings: [number, number][][] } | { x: number; y: number };
type Feature<Row> = { attributes: Row; geometry?: Shape };

/** Web addresses get turned down from here on. */
const LONGEST_ADDRESS = 4_000;

/** One question to a map layer, word for word. */
export async function ask<Answer>(layer: string, params: Record<string, string>, timeout = 40_000) {
  const query = new URLSearchParams({ f: "json", ...params });
  const isLong = query.toString().length > LONGEST_ADDRESS;
  const response = await fetch(isLong ? `${layer}/query` : `${layer}/query?${query}`, {
    ...(isLong && { method: "POST", body: query }),
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw new Error(`${layer} answered ${response.status}`);
  const answer = (await response.json()) as Answer & { error?: { message: string } };
  // Errors arrive as a normal answer.
  if (answer.error) throw new Error(`${layer} answered: ${answer.error.message}`);
  return answer;
}

/** The first rows that match, with their shapes. For lookups while someone waits. */
export async function findInLayer<Row>(layer: string, outFields: readonly string[], params: Record<string, string>, timeout?: number) {
  const { features } = await ask<{ features: Feature<Row>[] }>(
    layer,
    { outFields: outFields.join(","), resultRecordCount: "30", outSR: "4326", ...params },
    timeout,
  );
  return features;
}

/** Every row of a map layer that matches. */
export async function downloadLayer<Row>(layer: string, { where, outFields, shapes = false, rowId = "OBJECTID", also }: Query) {
  const { count } = await patiently(() => ask<{ count: number }>(layer, { ...also, where, returnCountOnly: "true" }));
  const offsets = Array.from({ length: Math.ceil(count / PAGE_SIZE) }, (_, page) => page * PAGE_SIZE);
  const pages = await inTurns(offsets, (offset) =>
    patiently(() =>
      ask<{ features: Feature<Row>[] }>(layer, {
        ...also,
        where,
        outFields: outFields.join(","),
        orderByFields: rowId,
        resultOffset: String(offset),
        resultRecordCount: String(PAGE_SIZE),
        returnGeometry: String(shapes),
        outSR: "4326",
        geometryPrecision: "6",
      }),
    ),
  );
  return pages.flatMap(({ features }) => features);
}

/** The same for tables of millions of rows, whose servers give up when they are asked for a late page. Without shapes. */
export async function downloadLongTable<Row>(layer: string, { where, outFields }: Pick<Query, "where" | "outFields">) {
  const { objectIds } = await patiently(() => ask<{ objectIds: number[] | null }>(layer, { where, returnIdsOnly: "true" }));
  return inBatches(objectIds ?? [], IDS_AT_ONCE, async (ids) => {
    const question = { objectIds: ids.join(","), outFields: outFields.join(","), returnGeometry: "false" };
    const { features } = await patiently(() => ask<{ features: Feature<Row>[] }>(layer, question));
    return features.map(({ attributes }) => attributes);
  });
}

/* ---------- Where to look ---------- */

/** Everything in a rectangle. */
export const within = ({ west, south, east, north }: Bounds) => ({
  geometry: [west, south, east, north].join(","),
  geometryType: "esriGeometryEnvelope",
  inSR: "4326",
});

/** Everything within about this many meters. */
export const near = (point: LatLon, radius: number) => within(boundsAround(point, radius));

/** Whatever a point lies in. */
export const under = ({ lat, lon }: LatLon) => ({
  geometry: `${lon},${lat}`,
  geometryType: "esriGeometryPoint",
  inSR: "4326",
  spatialRel: "esriSpatialRelIntersects",
});

/** A page that shows one record, limited to these columns. */
export const recordPage = (layer: string, where: string, columns: readonly string[]) =>
  `${layer}/query?${new URLSearchParams({ where, outFields: columns.join(","), returnGeometry: "false", f: "html" })}`;

/** The point itself, or the balance point of the outer ring. */
export function centerOf(shape: Shape | undefined): LatLon | undefined {
  if (shape && "x" in shape) return { lat: shape.y, lon: shape.x };
  const ring = shape?.rings[0];
  if (!ring?.length) return undefined;
  const [lon0, lat0] = ring[0];
  let [area, x, y] = [0, 0, 0];
  for (let i = 1; i < ring.length; i++) {
    // Measured from the first corner, or tiny sites would drown in rounding.
    const [ax, ay, bx, by] = [ring[i - 1][0] - lon0, ring[i - 1][1] - lat0, ring[i][0] - lon0, ring[i][1] - lat0];
    const cross = ax * by - bx * ay;
    area += cross;
    x += (ax + bx) * cross;
    y += (ay + by) * cross;
  }
  if (area === 0) return { lat: lat0, lon: lon0 };
  // Six decimals are a hand's width.
  return { lat: Number((lat0 + y / (3 * area)).toFixed(6)), lon: Number((lon0 + x / (3 * area)).toFixed(6)) };
}
