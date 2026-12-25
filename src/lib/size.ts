import type { Project } from "@/cities/types";

type Sized = Pick<Project, "floors" | "homes">;
/** What two buildings can be compared by. */
export type SizeUnit = keyof Sized;

/** Few, so that a building of unknown height is rather thought too tall than too small. */
const HOMES_PER_FLOOR = 6;

/** Floors if known, homes if known, otherwise nothing. */
export function sizeOf({ floors, homes }: Sized) {
  if (floors) return { value: floors, unit: floors === 1 ? "floor" : "floors" };
  if (homes) return { value: homes, unit: homes === 1 ? "home" : "homes" };
  return null;
}

/** Only good for putting buildings in order. Never shown. */
export const roughFloors = ({ floors, homes }: Sized) => floors ?? (homes ?? 0) / HOMES_PER_FLOOR;

const most = <Item extends Sized>(items: Item[], unit: SizeUnit) =>
  items.reduce<Item | null>((best, item) => ((item[unit] ?? 0) > (best?.[unit] ?? 0) ? item : best), null);

/**
 * The building that stands out: the tallest one, or the one with the most homes
 * when some building of unknown height may well be taller.
 */
export function biggestOf<Item extends Sized>(items: Item[]): { item: Item; unit: SizeUnit } | null {
  const [tallest, largest] = [most(items, "floors"), most(items, "homes")];
  const isSure = items.every((item) => item.floors || roughFloors(item) <= (tallest?.floors ?? 0));
  if (tallest && isSure) return { item: tallest, unit: "floors" };
  return largest && { item: largest, unit: "homes" };
}
