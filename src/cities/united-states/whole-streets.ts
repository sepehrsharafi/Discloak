import { distanceBetween } from "@/lib/geo";
import { inTurns } from "@/lib/in-turns";
import { askAgain } from "../shared/ask-again";
import { patiently } from "../shared/request";
import type { StoredProject } from "../types";
import { type AddressLayer, listAround } from "./address-layer";
import { fitsTyped, isType, properAddress } from "./addresses";
import type { Listed } from "./places";

/** Farther away than this, a street with the same name is another street. */
const SAME_STREET = 150;
/** Before a slow question is asked again. */
const PATIENCE = 10_000;

const hasType = (address: string) => address.toUpperCase().split(" ").slice(2).some(isType);

/** "762 Amherst East" is on East Amherst Street, like the houses next to it. */
export function withWholeStreet(project: StoredProject, listed: Listed[]): StoredProject {
  const [number] = project.address.split(" ");
  const [nearest] = listed
    .filter(({ street }) => fitsTyped(project.address, `${number} ${street}`))
    .map((place) => ({ street: place.street, distance: distanceBetween(project, place) }))
    .sort((a, b) => a.distance - b.distance);
  return nearest && nearest.distance <= SAME_STREET ? { ...project, address: properAddress(number, nearest.street) } : project;
}

/** Some permits leave out whether it is a street or an avenue. */
export const withWholeStreets = (source: AddressLayer, projects: StoredProject[]) =>
  inTurns(projects, async (project) => {
    if (hasType(project.address)) return project;
    const ask = () => listAround(source, project, SAME_STREET);
    // Hundreds of questions in a row, so one that fails must not cost the whole city.
    return withWholeStreet(project, await patiently(() => askAgain(ask, ask, PATIENCE)));
  });
