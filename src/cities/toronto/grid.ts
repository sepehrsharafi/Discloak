import type { LatLon } from "../types";

// NAD83 / MTM zone 10 (EPSG:2952), the grid of the city's maps.
const SEMI_MAJOR = 6_378_137;
const FLATTENING = 1 / 298.257222101;
const SCALE = 0.9999;
const FALSE_EASTING = 304_800;
const CENTRAL_MERIDIAN = -79.5;

/**
 * The planning records still use the grid's predecessor from 1927. Within the
 * city the two differ by the same distance everywhere, give or take 30 cm.
 */
const SINCE_1927 = { x: 15.75, y: 222.06 };

const E2 = FLATTENING * (2 - FLATTENING);
const EP2 = E2 / (1 - E2);
const degrees = (radians: number) => (radians * 180) / Math.PI;

/** Meters on the 1927 grid to degrees, with the usual series for a transverse Mercator. */
export function fromGrid(oldX: number, oldY: number): LatLon {
  const [x, y] = [oldX + SINCE_1927.x, oldY + SINCE_1927.y];
  const e1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2));
  const mu = y / SCALE / (SEMI_MAJOR * (1 - E2 / 4 - (3 * E2 ** 2) / 64 - (5 * E2 ** 3) / 256));
  const foot =
    mu +
    ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) +
    ((21 * e1 ** 2) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) +
    ((151 * e1 ** 3) / 96) * Math.sin(6 * mu);

  const c = EP2 * Math.cos(foot) ** 2;
  const t = Math.tan(foot) ** 2;
  const bend = 1 - E2 * Math.sin(foot) ** 2;
  const n = SEMI_MAJOR / Math.sqrt(bend);
  const r = (SEMI_MAJOR * (1 - E2)) / bend ** 1.5;
  const d = (x - FALSE_EASTING) / (n * SCALE);

  const lat =
    foot -
    ((n * Math.tan(foot)) / r) *
      (d ** 2 / 2 - ((5 + 3 * t + 10 * c - 4 * c ** 2 - 9 * EP2) * d ** 4) / 24);
  const lon =
    (d - ((1 + 2 * t + c) * d ** 3) / 6 + ((5 - 2 * c + 28 * t - 3 * c ** 2 + 8 * EP2 + 24 * t ** 2) * d ** 5) / 120) /
    Math.cos(foot);
  return { lat: degrees(lat), lon: CENTRAL_MERIDIAN + degrees(lon) };
}
