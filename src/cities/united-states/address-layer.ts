import type { Bounds } from "@/lib/geo";
import { inBatches } from "@/lib/in-turns";
import type { LatLon } from "../types";
import { centerOf, downloadLayer, findInLayer, near, quoted, within as inRectangle } from "../shared/arcgis";
import { properAddress, readTypedAddress } from "./addresses";
import { CLOSE_ENOUGH, type Listed, placesFrom } from "./places";

/** Where a city, county or state keeps a map layer of its addresses, and what its columns are called. */
export type AddressLayer = {
  city: string;
  layer: string;
  /** The house number. Some layers keep it as text. */
  number: { column: string; isText?: boolean };
  /** The name of the street alone: "MAIN". */
  name: string;
  /** The columns that make up the whole street, in order: "N", "MAIN", "ST". */
  street: readonly string[];
  /** Set where names are written "Main" instead of "MAIN". */
  mixedCase?: boolean;
  /** Set where the direction is part of the name: "W MAIN". */
  startsWithDirection?: boolean;
  /** For layers that cover more than this city. */
  within?: string;
  /** The same as an area, for servers that are quicker with those. */
  inside?: Bounds;
  lotId?: string;
  /** Set where the records write the number of a lot in another way than the rest of the site. */
  readLotId?: (recorded?: string | null) => string | undefined;
};

/** Streets per request. Longer addresses are turned down by some servers. */
const STREETS_AT_ONCE = 40;
const REQUESTS_AT_ONCE = 3;
const MOST_FOUND = "500";

type Row = Record<string, string | number | null>;

function reader({ number, street, lotId, readLotId = (recorded) => recorded || undefined }: AddressLayer) {
  const columns = [...new Set([number.column, ...street, ...(lotId ? [lotId] : [])])];
  const read = (row: Row, spot: LatLon | undefined): Listed[] => {
    const houseNumber = String(row[number.column] ?? "").trim();
    const wholeStreet = street.map((column) => String(row[column] ?? "").trim()).filter(Boolean).join(" ");
    if (!spot || !/^[1-9]/.test(houseNumber) || !wholeStreet) return [];
    return [{ number: houseNumber, street: wholeStreet, lotId: lotId && readLotId(row[lotId]?.toString()), ...spot }];
  };
  return { columns, read };
}

/** Every address within about this many meters. */
export async function listAround(source: AddressLayer, point: LatLon, radius: number) {
  const { columns, read } = reader(source);
  const found = await findInLayer<Row>(source.layer, columns, {
    where: source.within ?? "1=1",
    resultRecordCount: MOST_FOUND,
    ...near(point, radius),
  });
  return found.flatMap(({ attributes, geometry }) => read(attributes, centerOf(geometry)));
}

/** Search and clicks for a city whose addresses are in a map layer. */
export function placesInLayer(source: AddressLayer) {
  const { columns, read } = reader(source);
  const { layer, name, number, mixedCase, startsWithDirection, within = "1=1", inside } = source;

  async function fetchListed(params: Record<string, string>) {
    const found = await findInLayer<Row>(layer, columns, { resultRecordCount: MOST_FOUND, ...params });
    return found.flatMap(({ attributes, geometry }) => read(attributes, centerOf(geometry)));
  }

  const nameColumn = mixedCase ? `UPPER(${name})` : name;
  return placesFrom({
    city: source.city,
    find: ({ houseNumber, names }) => {
      const sameNumber = `${number.column}=${number.isText ? quoted(String(houseNumber)) : houseNumber}`;
      const sameName = names
        .flatMap((start) => (startsWithDirection ? ["", "_ ", "__ "].map((direction) => direction + start) : [start]))
        .map((start) => `${nameColumn} LIKE ${quoted(`${start}%`)}`)
        .join(" OR ");
      return fetchListed({ where: `${sameNumber} AND (${sameName}) AND ${within}`, ...(inside && inRectangle(inside)) });
    },
    around: (point) => listAround(source, point, CLOSE_ENOUGH),
  });
}

/** One spelling per address, however it was recorded. */
const keyOf = (address: string) => address.toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();

const PLAIN_TYPE = / (?:Street|Avenue|Road|Drive|Lane|Court|Place|Way|Boulevard|Circle|Trail|Parkway|Terrace)(?: \w+)?$/;

/** Every way the lists may spell the street of an address, without its number and direction. */
function streetNames(address: string) {
  const names = readTypedAddress(address)?.names ?? [];
  // "Quail Run" is a name and a type in one.
  return PLAIN_TYPE.test(address) ? names : [...names, address.toUpperCase().split(" ").slice(1).join(" ")];
}

/**
 * Looks up permits that come without a spot. Asks for whole streets, because
 * new houses come by the dozen. Addresses that are not in the list stay unknown.
 */
export async function locateInLayer(source: AddressLayer, addresses: string[]) {
  const listed = new Map<string, Listed>();
  for (const place of await listStreets(source, addresses)) {
    const key = keyOf(properAddress(place.number, place.street));
    if (!listed.has(key)) listed.set(key, place);
  }
  return (address: string) => listed.get(keyOf(address));
}

/** Every address on the streets that these are on. */
async function listStreets(source: AddressLayer, addresses: string[]) {
  const { columns, read } = reader(source);
  const { layer, name, mixedCase, within = "1=1", inside } = source;
  const download = (some: string[]) =>
    downloadLayer<Row>(layer, {
      where: `${mixedCase ? `UPPER(${name})` : name} IN (${some.map(quoted).join(",")}) AND ${within}`,
      outFields: columns,
      shapes: true,
      also: inside && inRectangle(inside),
    });
  const found = await inBatches([...new Set(addresses.flatMap(streetNames))], STREETS_AT_ONCE, download, REQUESTS_AT_ONCE);
  return found.flatMap(({ attributes, geometry }) => read(attributes, centerOf(geometry)));
}
