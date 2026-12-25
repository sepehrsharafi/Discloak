import { distanceBetween } from "@/lib/geo";
import type { LatLon, StoredProject } from "../types";
import { downloadAreaNames, nearestPostcodes, type Postcode } from "./postcodes";

/** An application with everything but the names of the place it is in. */
export type Site = Omit<StoredProject, "lat" | "lon" | "district" | "area"> & {
  point: LatLon;
  /** Details of one phase of a bigger plan. */
  isPhase: boolean;
};

const PROGRESS = ["approved_to_build", "plans_approved", "proposed", "finished"];
/** Meters between two applications that are still about the same building. */
const SAME_SPOT = { anyAddress: 10, sameNumber: 25, sameAddress: 200 };

/** "Land rear of 143 Erith Road" and "143 Erith Road" share "143 erith road". */
const numberAndStreet = (address: string) => address.toLowerCase().match(/\d.*$/)?.[0];

function isSameSite(a: Site, b: Site) {
  // Cheap checks first: this runs for every pair.
  if (a.kind !== b.kind || Math.abs(a.point.lat - b.point.lat) > 0.002) return false;
  const distance = distanceBetween(a.point, b.point);
  if (distance <= SAME_SPOT.anyAddress) return true;
  // Without a house number, two sites in one street look the same.
  const number = numberAndStreet(a.address);
  if (!number || distance > SAME_SPOT.sameAddress) return false;
  return a.address === b.address || (distance <= SAME_SPOT.sameNumber && number === numberAndStreet(b.address));
}

/** One entry per building: revised plans and later phases give way to the main application. */
export function withoutRepeats(sites: Site[]) {
  const best = sites.toSorted(
    (a, b) =>
      PROGRESS.indexOf(a.stage) - PROGRESS.indexOf(b.stage) ||
      Number(a.isPhase) - Number(b.isPhase) ||
      (b.filedOn ?? b.id).localeCompare(a.filedOn ?? a.id),
  );
  const kept: Site[] = [];
  for (const site of best) if (!kept.some((other) => isSameSite(site, other))) kept.push(site);
  return kept;
}

/** Adds the district and the neighborhood, and drops the sites that lie just outside the city. */
export async function toProjects(
  sites: Site[],
  districtOf: (postcode: Postcode) => string | undefined,
): Promise<StoredProject[]> {
  const [postcodes, areaNames] = await Promise.all([
    nearestPostcodes(sites.map(({ point }) => point), 1000),
    downloadAreaNames(),
  ]);
  return sites.flatMap(({ id, kind, stage, address, floors, homes, filedOn, permittedOn, point }, index) => {
    const nearest = postcodes[index];
    const district = nearest && districtOf(nearest);
    if (!district) return [];
    const area = areaNames.get(nearest.codes.msoa21)?.split(/ & |, /);
    return [{ id, kind, stage, address, district, floors, homes, filedOn, permittedOn, area, ...point }];
  });
}
