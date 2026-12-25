export type Point = { x: number; y: number };

/** How fast the opening may travel on its own, on average, in pixels per second. */
const PACE = 150;
const SHORTEST = 2.5;
const LONGEST = 7;

/** Starts and stops without a jolt: speed and acceleration are zero at both ends. */
const easeBothEnds = (t: number) => t ** 3 * (t * (6 * t - 15) + 10);

/** How long the way to the path takes, in seconds. Decided once, when it sets off. */
export function walkTime(from: Point, path: Point) {
  const distance = Math.hypot(path.x - from.x, path.y - from.y);
  return Math.min(LONGEST, Math.max(SHORTEST, distance / PACE));
}

/**
 * Leads the opening from where a mouse was left to a path of its own. It sets
 * off from standstill and only gradually takes up the movement of the path.
 * `share` is how much of the walking time has passed, from 0 to 1.
 */
export function leadAway(from: Point, path: Point, share: number): Point {
  const eased = easeBothEnds(Math.min(1, share));
  return { x: from.x + (path.x - from.x) * eased, y: from.y + (path.y - from.y) * eased };
}
