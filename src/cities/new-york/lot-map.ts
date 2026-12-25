import type { LatLon } from "../types";
import { buildingAddress, fullStreet, splitLine } from "./addresses";
import { lotIdFromNumber } from "./lots";
import { normalizeStreet } from "./streets";

/** The city's own maps: lots from the planning department, buildings and doors from its technology office. */
const LOTS = "https://services5.arcgis.com/GfwWNkhOj9bNBqoJ/arcgis/rest/services/MAPPLUTO/FeatureServer/0";
const BUILDINGS = "https://services6.arcgis.com/yG5s3afENB5iO9fj/arcgis/rest/services/BUILDING_view/FeatureServer/0";
const DOORS = "https://services6.arcgis.com/yG5s3afENB5iO9fj/arcgis/rest/services/AddressPoint_view/FeatureServer/0";

export type Lot = LatLon & { id: string; address?: string; squareFeet: number; buildings: number };

/** An address on one building. A place name is an address of its own, such as "1 Bryant Park". */
export type Door = { houseNumber: string; street: string; isPlaceName: boolean };

async function ask<Attributes>(layer: string, fields: string, question: Record<string, string>) {
  const params = new URLSearchParams({ ...question, outFields: fields, returnGeometry: "false", f: "json" });
  const response = await fetch(`${layer}/query?${params}`, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`The city map answered ${response.status}`);
  // A failed query answers 200, with the problem inside.
  const { features } = (await response.json()) as { features?: { attributes: Attributes }[] };
  if (!features) throw new Error("The city map could not answer");
  return features.map(({ attributes }) => attributes);
}

const under = ({ lat, lon }: LatLon) => ({
  geometry: `${lon},${lat}`,
  geometryType: "esriGeometryPoint",
  inSR: "4326",
  spatialRel: "esriSpatialRelIntersects",
});

type LotAttributes = { BBL: number; Address: string | null; Latitude: number; Longitude: number; LotArea: number; NumBldgs: number };

async function findLot(question: Record<string, string>): Promise<Lot | null> {
  const [found] = await ask<LotAttributes>(LOTS, "BBL,Address,Latitude,Longitude,LotArea,NumBldgs", question);
  const id = found && lotIdFromNumber(String(found.BBL));
  if (!id) return null;
  return {
    id,
    address: found.Address?.trim() || undefined,
    lat: found.Latitude,
    lon: found.Longitude,
    squareFeet: found.LotArea,
    buildings: found.NumBldgs,
  };
}

/** The lot a point lies in. Streets belong to none. */
export const lotAt = (point: LatLon) => findLot(under(point));
export const lotById = (lotId: string) => findLot({ where: `BBL=${Number(lotId)}` });

/** The outline of a lot, as rings of longitude and latitude. */
export async function lotShape(lotId: string): Promise<number[][][]> {
  const params = new URLSearchParams({ where: `BBL=${Number(lotId)}`, outFields: "BBL", outSR: "4326", f: "json" });
  const response = await fetch(`${LOTS}/query?${params}`, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`The city map answered ${response.status}`);
  const { features } = (await response.json()) as { features?: { geometry: { rings: number[][][] } }[] };
  if (!features?.length) throw new Error(`The city map has no lot ${lotId}`);
  return features[0].geometry.rings;
}

/** Lots without a building share a number such as 2000000, which says nothing. */
export const realBuilding = (number: unknown) => (Number(number) % 1_000_000 ? Number(number) : null);

/** The city's number for the building under a point. */
export async function buildingAt(point: LatLon) {
  const [building] = await ask<{ BIN: number }>(BUILDINGS, "BIN", under(point));
  return realBuilding(building?.BIN);
}

type DoorAttributes = {
  HOUSE_NUMBER: string | null;
  HOUSE_NUMBER_SUFFIX: string | null;
  FULL_STREET_NAME: string | null;
  SPECIAL_CONDITION: string | null;
};

export async function doorsOf(building: number): Promise<Door[]> {
  const doors = await ask<DoorAttributes>(DOORS, "HOUSE_NUMBER,HOUSE_NUMBER_SUFFIX,FULL_STREET_NAME,SPECIAL_CONDITION", {
    // Status 5 is a door that is gone.
    where: `BIN=${building} AND (ADDRESS_STATUS IS NULL OR ADDRESS_STATUS <> '5')`,
  });
  return doors.flatMap((door) =>
    door.HOUSE_NUMBER && door.FULL_STREET_NAME
      ? [{
          houseNumber: door.HOUSE_NUMBER + (door.HOUSE_NUMBER_SUFFIX ?? ""),
          street: door.FULL_STREET_NAME,
          isPlaceName: door.SPECIAL_CONDITION === "P",
        }]
      : [],
  );
}

const streetKey = (street: string) => normalizeStreet(fullStreet(street));
/** "350" and "350A" are both 350, "12-08" is 1208. */
const numberOf = (houseNumber: string) => Number(houseNumber.replace(/\D/g, ""));

type Named = Pick<Door, "houseNumber" | "street">;

/** House numbers along one block front differ by no more than this. */
const SAME_FRONT = 20;

/** The door on the same block front with the number closest to this one, or the address itself when only a letter differs. */
function doorNear(line: string, doors: Door[]): Named | undefined {
  const { houseNumber, street } = splitLine(line);
  const distance = (door: Door) => (houseNumber ? Math.abs(numberOf(door.houseNumber) - numberOf(houseNumber)) : 0);
  const [closest] = doors
    .filter((door) => streetKey(door.street) === streetKey(street) && distance(door) <= SAME_FRONT)
    .sort((a, b) => distance(a) - distance(b) || a.houseNumber.length - b.houseNumber.length);
  return closest && houseNumber && distance(closest) === 0 ? { houseNumber, street } : closest;
}

/**
 * The address people know a building by. Land records name the lowest number of
 * a whole block front, "338 5 Avenue", where the Empire State Building has its
 * door at 350. The address someone pointed at counts first, if there is one.
 */
export function commonAddress({ address = "", buildings }: Pick<Lot, "address" | "buildings">, doors: Door[], pointedAt = "") {
  const door =
    doors.find(({ isPlaceName }) => isPlaceName) ?? doorNear(pointedAt, doors) ?? doorNear(address, doors);
  if (door) return buildingAddress(door.houseNumber, door.street);
  const { houseNumber, street } = splitLine(address);
  // On a lot with many buildings, the recorded address can be that of another one.
  if (houseNumber && (buildings <= 1 || doors.length === 0)) return buildingAddress(houseNumber, street);
  return doors[0] ? buildingAddress(doors[0].houseNumber, doors[0].street) : null;
}
