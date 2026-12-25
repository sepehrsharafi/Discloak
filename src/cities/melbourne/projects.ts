import { earliest, monthsAgo, roundedPoint } from "../records";
import type { LatLon, ProjectKind, Stage, StoredProject } from "../types";
import {
  areaOf,
  createLocator,
  downloadProperties,
  type Property,
  propertyOf,
  streetLine,
  type StreetAddress,
} from "./addresses";
import { downloadTallestBuildings } from "./buildings";
import {
  type Development,
  downloadDevelopments,
  isStale,
  kindOfDevelopment,
  replaces,
  withoutAmendments,
} from "./developments";
import { datasets, recordPageUrl } from "./open-data";
import { downloadPermits, isLive } from "./permits";
import { finishedAfter, isAt, isPrecise, type LocatedPermit, locatePermit, matchPermits, pointOf } from "./sites";

/** Cheaper conversions are lifts, terraces and single rooms. */
const MAJOR_CONVERSION = 1_500_000;

const DEVELOPMENT_KEY = /^X\d+/;

/** The city's own page with the record. One development can be several buildings. */
export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  DEVELOPMENT_KEY.test(id)
    ? recordPageUrl(datasets.developments, id.split("+").join(" OR "))
    : recordPageUrl(datasets.permits, `"${id}"`);

const place = (address: StreetAddress, point: LatLon) => ({
  address: streetLine(address),
  district: address.suburb,
  area: [areaOf(address)],
  ...roundedPoint(point.lat, point.lon),
});

/** The wording of a permit says more than a comparison of heights. */
const kindOfPermits = (permits: LocatedPermit[]): ProjectKind | undefined =>
  permits.find(({ kind }) => kind === "new_building")?.kind ?? permits.at(0)?.kind;

export function projectOfDevelopment(
  plan: Development,
  permits: LocatedPermit[],
  property: Property | undefined,
  existingFloors: number | undefined,
): StoredProject | null {
  const kind = kindOfPermits(permits) ?? kindOfDevelopment(plan, existingFloors);
  if (!kind) return null;
  const stage: Stage = plan.stage === "plans_approved" && permits.length > 0 ? "approved_to_build" : plan.stage;
  return {
    id: plan.keys.join("+"),
    kind,
    stage,
    ...place(plan.address, pointOf(plan.point, property)),
    lotId: property?.id ?? plan.propertyId,
    // For a conversion the list may count only the floors that are added or changed.
    floors: kind === "new_building" ? plan.floors : undefined,
    homes: plan.homes,
    permittedOn: stage === "approved_to_build" ? earliest(permits.map((permit) => permit.issuedOn)) : undefined,
  };
}

export function projectOfPermit(permit: LocatedPermit, today: string): StoredProject | null {
  const spot = permit.spots.find(({ address }) => isPrecise(address));
  const isFinished = permit.finishedOn !== undefined && permit.finishedOn >= monthsAgo(12, new Date(today));
  if (!spot || !(isFinished || isLive(permit, today))) return null;
  const isNew = permit.kind === "new_building";
  return {
    id: permit.id,
    kind: permit.kind,
    stage: isFinished ? "finished" : "approved_to_build",
    ...place(spot.address, spot.point),
    lotId: spot.id,
    floors: isNew ? permit.floors : undefined,
    homes: isNew ? permit.homes : undefined,
    permittedOn: permit.issuedOn,
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const today = new Date().toISOString().slice(0, 10);
  const year = Number(today.slice(0, 4));
  const [listed, permits, tallest, properties] = await Promise.all([
    downloadDevelopments(),
    downloadPermits(today),
    downloadTallestBuildings(year),
    downloadProperties(),
  ]);

  const plans = withoutAmendments(listed);
  const locate = createLocator(properties);
  const located = permits.map((permit) => locatePermit(permit, locate));
  const works = located.filter(
    ({ kind, cost }) => kind === "new_building" || (kind === "conversion" && cost >= MAJOR_CONVERSION),
  );
  const { byDevelopment, unmatched } = matchPermits(works, plans, today);

  const isPermitted = (plan: Development) => byDevelopment.has(plan);
  const developments = plans
    .filter((plan) => plan.stage !== "finished" || plan.completedIn === year)
    .filter((plan) => isPermitted(plan) || !isStale(plan))
    .filter((plan) => isPermitted(plan) || !plans.some((other) => replaces(other, plan, isPermitted(other))))
    .map((plan) =>
      projectOfDevelopment(
        plan,
        byDevelopment.get(plan) ?? [],
        propertyOf(plan.address, locate(plan.address)),
        tallest.get(plan.propertyId ?? ""),
      ),
    );

  const demolitions = located
    .filter(({ kind }) => kind === "demolition")
    // Nobody reports the end of a demolition once the new building stands there.
    .filter((permit) => !plans.some((plan) => finishedAfter(plan, permit) && permit.spots.some((spot) => isAt(spot, plan))));

  const others = [...unmatched, ...demolitions].map((permit) => projectOfPermit(permit, today));
  return [...developments, ...others].filter((project) => project !== null);
}
