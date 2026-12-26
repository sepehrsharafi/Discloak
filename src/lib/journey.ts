import type { City, LatLon } from "@/cities/types";

/** A place on the screen. */
export type Point = { x: number; y: number };

/** How long the cloak of the start screen takes to open for good, in seconds. */
export const OPENING_TIME = 1.1;
/** How long the pink dot takes to its place on the map, in seconds. */
export const DOT_TIME = 0.7;
/** After this the map shows, whether everything on it is there or not. In milliseconds. */
export const LONGEST_WAIT = 3000;

/** Where to start looking around in a city: where something is going on. */
export const startOf = (city: City): LatLon => city.examples[0] ?? city.center;
/** Close enough to click on single buildings, and far enough to see a neighborhood. */
export const NEIGHBORHOOD = 15.2;

/**
 * The way from the start screen to the map, one step after the other: the
 * words leave and the pink dot goes to its place, the cloak opens from there,
 * and only then the map fills up.
 */
export type Journey = {
  /** Where the pink dot leaves from. None when someone only wants to see the map. */
  dotFrom?: Point;
  /** Where on the screen the cloak opens, which is also where the dot goes. */
  opensAt: Point;
  /** What the opening waits for: the words and the dot, and then the map itself. */
  settled: boolean;
  drawn: boolean;
  /** Set when that took too long. */
  overdue: boolean;
  /** Whether the cloak is gone. */
  open: boolean;
  /** Whether the map has come to rest. */
  arrived: boolean;
};

/** Where a journey stands for the map: still hidden while it gets ready, or closing in as the cloak opens. */
export type Arrival = "hidden" | "opening" | null;
