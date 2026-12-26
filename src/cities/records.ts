/** Small helpers for reading the records of any city. */
import type { LatLon } from "./types";

/**
 * Puts everything that shares a key into one group, also when only a third
 * item connects two others. One site often has a permit per building.
 */
export function groupBySharedKeys<Item>(items: Item[], keysOf: (item: Item) => string[]): Item[][] {
  const parent = items.map((_, index) => index);
  const rootOf = (index: number): number => {
    let root = index;
    while (parent[root] !== root) {
      parent[root] = parent[parent[root]];
      root = parent[root];
    }
    return root;
  };

  const firstWithKey = new Map<string, number>();
  items.forEach((item, index) => {
    for (const key of keysOf(item)) {
      const first = firstWithKey.get(key);
      if (first === undefined) firstWithKey.set(key, index);
      else parent[rootOf(index)] = rootOf(first);
    }
  });

  const groups = new Map<number, Item[]>();
  items.forEach((item, index) => {
    const root = rootOf(index);
    const group = groups.get(root);
    if (group) group.push(item);
    else groups.set(root, [item]);
  });
  return [...groups.values()];
}

/** The date a number of months ago, as "2025-06-30", to compare with dates in the records. */
export function monthsAgo(months: number, today = new Date()) {
  const date = new Date(today);
  date.setUTCMonth(date.getUTCMonth() - months);
  return date.toISOString().slice(0, 10);
}

/** Older filings have mostly run out, were abandoned, or are long finished. */
export const MONTHS_READ = 60;

export const day = (value?: string | null) => value?.slice(0, 10) || undefined;

export const positive = (value?: string | number | null) => {
  const number = Math.round(Number(value));
  return number > 0 ? number : undefined;
};

const known = <Value>(values: (Value | undefined)[]) => values.filter((value) => value !== undefined);

/** Adds up what is known. Undefined when nothing is. */
export function sumKnown(values: (number | undefined)[]) {
  const numbers = known(values);
  return numbers.length > 0 ? numbers.reduce((sum, number) => sum + number, 0) : undefined;
}

export function largest(values: (number | undefined)[]) {
  const numbers = known(values);
  return numbers.length > 0 ? Math.max(...numbers) : undefined;
}

export const earliest = (dates: (string | undefined)[]) => known(dates).sort().at(0);

/** Most frequent first. */
export const byFrequency = (items: string[]) =>
  [...Map.groupBy(items, (item) => item)].sort(([, a], [, b]) => b.length - a.length).map(([item]) => item);

/** Six decimals are 10 cm. More only makes the file bigger. */
export const roundedPoint = (lat: number, lon: number): LatLon => ({
  lat: Number(lat.toFixed(6)),
  lon: Number(lon.toFixed(6)),
});
