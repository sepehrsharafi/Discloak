/** What a filing claims, next to everything it can be checked against. Heights in feet, areas in square feet. */
export type SizeClaim = {
  floors?: number;
  homes?: number;
  height?: number;
  floorArea?: number;
  /** Set when the floor area is that of the whole building, not only of the part that is worked on. */
  isWholeBuilding: boolean;
  /** What the city's land records say about the same lot. */
  lot?: { floors?: number; homes?: number };
};

/** The tallest building in the city has 98 floors. Some filings claim a thousand. */
const MOST_FLOORS = 130;
/** Houses of up to six floors are too common to doubt. */
const ORDINARY_FLOORS = 6;
const LEAST_HEIGHT_PER_FLOOR = 7;
const LEAST_AREA_PER_FLOOR = 250;
const MOST_HOMES_PER_FLOOR = 100;
/** How much of a claim the land records have to confirm. They run a little behind. */
const CONFIRMED = 0.6;

/** "2.5" floors often end up as "25". One fitting number is enough to believe a claim. */
function areFloorsPlausible(floors: number, { homes = 0, height, floorArea = 0, isWholeBuilding, lot }: SizeClaim) {
  if (floors <= ORDINARY_FLOORS) return true;
  if (floors > MOST_FLOORS) return false;
  const checks: boolean[] = [];
  if (lot?.floors) checks.push(lot.floors >= floors * CONFIRMED);
  // A height is typed as carelessly as the floors, so it does not make a tower out of a family house.
  if (height) checks.push(height >= floors * LEAST_HEIGHT_PER_FLOOR && !(homes >= 1 && homes <= 3));
  const isLarge = floorArea >= floors * LEAST_AREA_PER_FLOOR;
  if (isLarge || isWholeBuilding) checks.push(isLarge);
  return checks.length === 0 || checks.includes(true);
}

/** Floors and homes as claimed, without the numbers that must be typing errors. */
export function plausibleSize(claim: SizeClaim): { floors?: number; homes?: number } {
  const floors = claim.floors && areFloorsPlausible(claim.floors, claim) ? claim.floors : undefined;
  const { homes, lot } = claim;
  const fits = homes && (homes <= (floors ?? 1) * MOST_HOMES_PER_FLOOR || (lot?.homes ?? 0) >= homes * CONFIRMED);
  return { floors, homes: fits ? homes : undefined };
}
