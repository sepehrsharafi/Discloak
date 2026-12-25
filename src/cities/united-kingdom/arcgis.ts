import type { LatLon } from "../types";

const AT_ONCE = 5;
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

async function ask<Answer>(layer: string, params: Record<string, string>) {
  const response = await fetch(`${layer}/query?${new URLSearchParams({ f: "json", ...params })}`, {
    signal: AbortSignal.timeout(40_000),
  });
  if (!response.ok) throw new Error(`${layer} answered ${response.status}`);
  const answer = (await response.json()) as Answer & { error?: { message: string } };
  // Errors arrive as a normal answer.
  if (answer.error) throw new Error(`${layer} answered: ${answer.error.message}`);
  return answer;
}

const TRIES = 3;
const PAUSE = 3_000;

/** For downloads at night, when a server that hesitates once should not cost a whole city. */
async function askPatiently<Answer>(layer: string, params: Record<string, string>): Promise<Answer> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await ask<Answer>(layer, params);
    } catch (error) {
      if (attempt === TRIES) throw error;
      await new Promise((resolve) => setTimeout(resolve, PAUSE * attempt));
    }
  }
}

/** The first rows that match, with their shapes. For lookups while someone waits. */
export async function findInLayer<Row>(layer: string, outFields: readonly string[], params: Record<string, string>) {
  const { features } = await ask<{ features: Feature<Row>[] }>(layer, {
    outFields: outFields.join(","),
    resultRecordCount: "30",
    outSR: "4326",
    ...params,
  });
  return features;
}

/** Every row of a council's map layer that matches. */
export async function downloadLayer<Row>(layer: string, { where, outFields, shapes = false, rowId = "OBJECTID", also }: Query, pageSize = 1000) {
  const { count } = await askPatiently<{ count: number }>(layer, { ...also, where, returnCountOnly: "true" });
  const offsets = Array.from({ length: Math.ceil(count / pageSize) }, (_, page) => page * pageSize);
  const features: Feature<Row>[] = [];
  for (let i = 0; i < offsets.length; i += AT_ONCE) {
    const pages = await Promise.all(
      offsets.slice(i, i + AT_ONCE).map((offset) =>
        askPatiently<{ features: Feature<Row>[] }>(layer, {
          ...also,
          where,
          outFields: outFields.join(","),
          orderByFields: rowId,
          resultOffset: String(offset),
          resultRecordCount: String(pageSize),
          returnGeometry: String(shapes),
          outSR: "4326",
          geometryPrecision: "6",
        }),
      ),
    );
    features.push(...pages.flatMap((page) => page.features));
  }
  return features;
}

/** The same for tables of millions of rows, whose servers give up when they are asked for a late page. Without shapes. */
export async function downloadLongTable<Row>(layer: string, { where, outFields }: Pick<Query, "where" | "outFields">) {
  const { objectIds } = await askPatiently<{ objectIds: number[] | null }>(layer, { where, returnIdsOnly: "true" });
  const ids = objectIds ?? [];
  const rows: Row[] = [];
  for (let start = 0; start < ids.length; start += IDS_AT_ONCE * AT_ONCE) {
    const parts = Array.from({ length: AT_ONCE }, (_, part) => ids.slice(start + part * IDS_AT_ONCE, start + (part + 1) * IDS_AT_ONCE));
    const answers = await Promise.all(
      parts
        .filter((part) => part.length > 0)
        .map((part) =>
          askPatiently<{ features: Feature<Row>[] }>(layer, { objectIds: part.join(","), outFields: outFields.join(","), returnGeometry: "false" }),
        ),
    );
    rows.push(...answers.flatMap(({ features }) => features.map(({ attributes }) => attributes)));
  }
  return rows;
}

/** A page that shows one record, limited to these columns. */
export const recordPage = (layer: string, where: string, columns: readonly string[]) =>
  `${layer}/query?${new URLSearchParams({ where, outFields: columns.join(","), returnGeometry: "false", f: "html" })}`;

/** A quoted SQL string. */
export const quoted = (value: string) => `'${value.replaceAll("'", "''")}'`;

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
