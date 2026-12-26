import type { Building } from "@/cities/france/buildings";
import { areaOn, contains, distanceToShape, type Geometry } from "@/cities/shared/shapes";
import type { LatLon } from "@/cities/types";
import { boundsAround } from "@/lib/geo";
import { FIELD_OF_VIEW } from "./panorama";

/** Anything smaller is a shed or a garage. In square meters. */
const SMALLEST_BUILDING = 40;
/** On a big estate, a building farther from the door than this probably has an address of its own. In meters. */
const DOOR_REACH = 20;

/** Closer to the wall than this shows only a wall, from farther away trees and traffic get in between. In meters. */
const NEAREST = 5;
const FARTHEST = 22;
/** How much of the picture the building has to fill. The middle counts more than the sides. */
const SMALLEST_SHARE = 0.65;
/** A wall seen more from the side than this is a view down the street. */
const STEEPEST = 50;

const radians = (degrees: number) => (degrees * Math.PI) / 180;
const degreesOf = (angle: number) => (angle * 180) / Math.PI;
const turn = (degrees: number) => ((degrees % 360) + 360) % 360;
/** From -180 to 180. */
export const between = (from: number, to: number) => turn(to - from + 180) - 180;

/** The compass direction from one place to another. */
export function bearingTo(from: LatLon, to: LatLon) {
  const east = (to.lon - from.lon) * Math.cos(radians(from.lat));
  return turn(degreesOf(Math.atan2(east, to.lat - from.lat)));
}

/**
 * The building of an address: the first one behind the door that stands on the
 * land of that address. A big block can stand on the land of many addresses,
 * then the door has to be inside it.
 */
export function buildingAt(buildings: Building[], land: Geometry, door: LatLon): Building | null {
  const distance = ({ shape }: Building) => distanceToShape(shape, door);
  const real = buildings.filter(({ shape, isLight }) => !isLight && areaOn(shape).total >= SMALLEST_BUILDING);
  const own = real.filter(({ shape }) => areaOn(shape, land).share > 0.5);
  if (own.length === 0) return real.find((building) => distance(building) === 0) ?? null;
  const closest = own.reduce((best, building) => (distance(building) < distance(best) ? building : best));
  return distance(closest) <= DOOR_REACH ? closest : null;
}

/** What a camera sees first in one direction. */
type Sight = { building: string; distance: number; /** 0 when looking straight at the wall. */ slant: number };
type Wall = { building: string; from: [number, number]; to: [number, number] };

/** All outer walls, in meters east and north of the camera. */
function wallsAround(camera: LatLon, buildings: Building[]): Wall[] {
  const { north, east } = boundsAround(camera, 1);
  const flat = ([lon, lat]: [number, number]): [number, number] => [
    (lon - camera.lon) / (east - camera.lon),
    (lat - camera.lat) / (north - camera.lat),
  ];
  return buildings.flatMap(({ id, shape }) => {
    const polygons = shape.type === "Polygon" ? [shape.coordinates] : shape.coordinates;
    return polygons.flatMap(([outline]) =>
      outline.slice(1).map((corner, index) => ({ building: id, from: flat(outline[index]), to: flat(corner) })),
    );
  });
}

function look(walls: Wall[], bearing: number): Sight | null {
  const [x, y] = [Math.sin(radians(bearing)), Math.cos(radians(bearing))];
  let first: Sight | null = null;
  for (const { building, from, to } of walls) {
    const [wx, wy] = [to[0] - from[0], to[1] - from[1]];
    const cross = x * wy - y * wx;
    if (cross === 0) continue;
    const distance = (from[0] * wy - from[1] * wx) / cross;
    const along = (from[0] * y - from[1] * x) / cross;
    if (distance <= 0 || along < 0 || along > 1 || (first && distance >= first.distance)) continue;
    first = { building, distance, slant: 90 - degreesOf(Math.asin(Math.min(1, Math.abs(cross) / Math.hypot(wx, wy)))) };
  }
  return first;
}

export type Aim = {
  /** The compass direction to point the picture in. */
  bearing: number;
  /** How much of the picture the building fills, from 0 to 1. */
  share: number;
  /** Where its front is seen, for a closer look at the picture itself. */
  front: { bearing: number; distance: number }[];
};

const HALF_VIEW = Math.floor(FIELD_OF_VIEW / 2);
const offsets = Array.from({ length: 2 * HALF_VIEW + 1 }, (_, index) => index - HALF_VIEW);
const weightOf = (offset: number) => Math.cos(radians(offset));
const FULL_WEIGHT = offsets.reduce((sum, offset) => sum + weightOf(offset), 0);

/**
 * Where to point the camera so that this building fills the picture, or null
 * when something stands in front of it, or it is too far, too close or too small.
 */
export function aimAt(camera: LatLon, target: Building, door: LatLon, buildings: Building[]): Aim | null {
  // A camera inside a building was not where it says it was.
  if (buildings.some((building) => contains(building.shape, camera))) return null;
  const walls = wallsAround(camera, buildings);
  const sights = Array.from({ length: 360 }, (_, bearing) => look(walls, bearing));
  const isFront = (bearing: number) => sights[turn(bearing)]?.building === target.id;

  const toDoor = Math.round(bearingTo(camera, door));
  let best: { bearing: number; share: number } | null = null;
  // Starting at the door, so of two equal views the one of the door wins.
  for (let step = 0; step <= 90; step++) {
    for (const bearing of [turn(toDoor + step), turn(toDoor - step)]) {
      const sight = sights[bearing];
      if (!isFront(bearing) || !sight || sight.slant > STEEPEST || sight.distance < NEAREST || sight.distance > FARTHEST) continue;
      const share = offsets.reduce((sum, offset) => sum + (isFront(bearing + offset) ? weightOf(offset) : 0), 0) / FULL_WEIGHT;
      if (share > (best?.share ?? 0) + 0.01) best = { bearing, share };
    }
  }
  if (!best || best.share < SMALLEST_SHARE) return null;
  const { bearing } = best;
  const front = offsets.filter((offset) => isFront(bearing + offset)).map((offset) => ({
    bearing: turn(bearing + offset),
    distance: sights[turn(bearing + offset)]!.distance,
  }));
  return { ...best, front };
}
