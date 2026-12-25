import type { LatLon } from "../types";
import { houseNumbers, type Property, SAME_STREET, sameAddress, type StreetAddress } from "./addresses";
import type { Development } from "./developments";
import { isLive, type Permit } from "./permits";
import { distanceBetween } from "@/lib/geo";

/** Which building permit belongs to which development. The two lists share nothing but addresses. */

type Locate = (address: StreetAddress) => Property | undefined;

export type LocatedPermit = Permit & { spots: Property[] };

/** A tower can have one address on the front street and another on the back. */
const NEXT_DOOR = 100;
/** Only a tower costs this much. */
const TOWER_COST = 10_000_000;
/** A permit that costs less per floor is for something else at the same address. Early stages can be cheap. */
const LEAST_PER_FLOOR = { plan: 500_000, approved: 100_000 };
/** Below this the cost was left out. */
const UNKNOWN_COST = 10_000;
/** "156-290 Grattan Street" is a whole university. The middle of it says nothing about the building. */
const LONGEST_SITE = 100;
/** A development farther than this from its own, normal sized property was entered at the wrong spot. */
const MISPLACED = { largestProperty: 10_000, distance: 90 };

export function isPrecise({ houseNumber }: StreetAddress) {
  const { from, to } = houseNumbers(houseNumber);
  return to - from <= LONGEST_SITE;
}

export const locatePermit = (permit: Permit, locate: Locate): LocatedPermit => ({
  ...permit,
  spots: permit.addresses.flatMap((address) => locate(address) ?? []),
});

/** The spot on the list, unless the city's own map disagrees. */
export const pointOf = (point: LatLon, property: Property | undefined) =>
  property && property.size <= MISPLACED.largestProperty && distanceBetween(point, property.point) > MISPLACED.distance
    ? property.point
    : point;

export const isAt = (spot: Property, { address, point }: Development) =>
  sameAddress(spot.address, address) && distanceBetween(spot.point, point) <= SAME_STREET;

const yearOf = (text?: string) => Number(text?.match(/20\d{2}/)?.[0] ?? 0);

/** Finished in the year of the permit or later, so it can be what the permit was for. */
export const finishedAfter = (plan: Development, permit: Permit) =>
  plan.completedIn !== undefined && plan.completedIn >= yearOf(permit.issuedOn);

function canBelongTo(permit: Permit, plan: Development, today: string) {
  if (plan.stage === "finished") return finishedAfter(plan, permit);
  if (yearOf(permit.issuedOn) < yearOf(plan.application)) return false;
  const costsEnough = (perFloor: number) => permit.cost >= perFloor * (plan.floors ?? 1);
  if (plan.stage === "approved_to_build") return permit.cost < UNKNOWN_COST || costsEnough(LEAST_PER_FLOOR.approved);
  return isLive(permit, today) && costsEnough(LEAST_PER_FLOOR.plan);
}

/** The furthest along first, then the newest. */
const byProgress = (a: Development, b: Development) => {
  const rank = (plan: Development) =>
    ["proposed", "plans_approved", "finished", "approved_to_build"].indexOf(plan.stage) * 1e8 +
    Number(plan.keys.at(-1)!.slice(1));
  return rank(b) - rank(a);
};

export type Matches = { byDevelopment: Map<Development, LocatedPermit[]>; unmatched: LocatedPermit[] };

export function matchPermits(permits: LocatedPermit[], developments: Development[], today: string): Matches {
  const byDevelopment = new Map<Development, LocatedPermit[]>();
  const assign = (permit: LocatedPermit, plans: Iterable<Development>) => {
    for (const plan of plans) byDevelopment.set(plan, [...(byDevelopment.get(plan) ?? []), permit]);
  };

  const elsewhere = permits.filter((permit) => {
    const plans = new Set(
      permit.spots.flatMap((spot) => {
        const candidates = developments
          .filter((plan) => isAt(spot, plan) && canBelongTo(permit, plan, today))
          .toSorted(byProgress);
        // Where one address has several, student housing is the one thing that both lists mention.
        return candidates.find(({ forStudents }) => forStudents === permit.forStudents) ?? candidates.at(0) ?? [];
      }),
    );
    // Some permits name every property of a large precinct. They are for the towers that are furthest along.
    const underWay = [...plans].filter((plan) => plan.stage === "approved_to_build");
    assign(permit, underWay.length > 0 ? underWay : plans);
    return plans.size === 0;
  });

  const unmatched = elsewhere.filter((permit) => {
    if (permit.kind !== "new_building" || permit.cost < TOWER_COST) return true;
    const distanceTo = (plan: Development) => Math.min(...permit.spots.map(({ point }) => distanceBetween(point, plan.point)));
    const nearest = developments
      .filter((plan) => plan.stage === "approved_to_build" || plan.stage === "finished")
      .filter((plan) => !byDevelopment.has(plan) && distanceTo(plan) <= NEXT_DOOR && canBelongTo(permit, plan, today))
      .toSorted((a, b) => distanceTo(a) - distanceTo(b))
      .slice(0, 1);
    assign(permit, nearest);
    return nearest.length === 0;
  });
  return { byDevelopment, unmatched };
}
