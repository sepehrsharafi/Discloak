import type { LatLon } from "@/cities/types";
import { distanceBetween } from "@/lib/geo";
import type { Street } from "./street-index";

/** One piece of a street, as the map has it. */
export type Piece = LatLon & { name: string };

/** Pieces with the same name that are farther apart than this are two streets. */
const SAME_STREET = 1_500;

function together(pieces: Piece[]): Piece[][] {
  const rest = new Set(pieces);
  const groups: Piece[][] = [];
  for (const start of pieces) {
    if (!rest.delete(start)) continue;
    const group = [start];
    // The group grows while it is being read.
    for (const piece of group) {
      for (const other of rest) {
        if (distanceBetween(piece, other) > SAME_STREET) continue;
        rest.delete(other);
        group.push(other);
      }
    }
    groups.push(group);
  }
  return groups;
}

/** The piece closest to the middle, because the middle of a bent street can lie in a river. */
function middlePiece(pieces: Piece[]) {
  const average = (of: (piece: Piece) => number) => pieces.reduce((sum, piece) => sum + of(piece), 0) / pieces.length;
  const middle = { lat: average(({ lat }) => lat), lon: average(({ lon }) => lon) };
  return pieces.reduce((a, b) => (distanceBetween(middle, b) < distanceBetween(middle, a) ? b : a));
}

/** Puts the pieces of a map together to streets. London has dozens of High Streets, one per district is offered. */
export function collectStreets(pieces: Piece[], districtOf: (point: LatLon) => string): Street[] {
  const byName = Map.groupBy(pieces, ({ name }) => name);
  const streets = new Map<string, Street>();
  for (const [name, all] of byName) {
    for (const group of together(all)) {
      const { lat, lon } = middlePiece(group);
      const street = { name, district: districtOf({ lat, lon }), lat, lon, size: group.length };
      const key = `${name}, ${street.district}`;
      if (street.size > (streets.get(key)?.size ?? 0)) streets.set(key, street);
    }
  }
  return [...streets.values()];
}
