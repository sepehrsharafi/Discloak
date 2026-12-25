import { query } from "@/db";
import { createStreetIndex, type Street, type StreetIndex } from "./street-index";

/** What `npm run streets` saves. Rows instead of objects, because a big city has many thousands. */
export type StreetRow = [name: string, district: string, lat: number, lon: number, size: number];

const round = (degrees: number) => Number(degrees.toFixed(5));

export const toRow = ({ name, district, lat, lon, size }: Street): StreetRow => [name, district, round(lat), round(lon), size];

const DAY = 24 * 60 * 60 * 1000;
const loaded = new Map<string, { at: number; index: Promise<StreetIndex | null> }>();

async function load(city: string) {
  const [row] = await query<{ data: StreetRow[] }>("select data from streets where city = $1", [city]);
  return row ? createStreetIndex(row.data.map(([name, district, lat, lon, size]) => ({ name, district, lat, lon, size }))) : null;
}

/** Every street of a city, ready to search. It stays in memory, so an answer takes milliseconds. */
export function streetsOf(city: string): Promise<StreetIndex | null> {
  const known = loaded.get(city);
  if (known && Date.now() - known.at < DAY) return known.index;
  const index = load(city);
  loaded.set(city, { at: Date.now(), index });
  // A failure should be tried again, not remembered.
  index.catch(() => loaded.delete(city));
  return index;
}
