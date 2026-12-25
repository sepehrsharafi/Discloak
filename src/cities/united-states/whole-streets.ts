import { distanceBetween } from "@/lib/geo";
import { askAgain } from "../canada-east/ask-again";
import type { StoredProject } from "../types";
import { type AddressLayer, listAround } from "./address-layer";
import { fitsTyped, isType, properAddress } from "./addresses";
import type { Listed } from "./places";

/** Farther away than this, a street with the same name is another street. */
const SAME_STREET = 150;
const AT_ONCE = 5;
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
export async function withWholeStreets(source: AddressLayer, projects: StoredProject[]) {
  const complete = async (project: StoredProject) => {
    if (hasType(project.address)) return project;
    const ask = () => listAround(source, project, SAME_STREET);
    return withWholeStreet(project, await askAgain(ask, ask, PATIENCE));
  };
  const completed: StoredProject[] = [];
  for (let start = 0; start < projects.length; start += AT_ONCE) {
    completed.push(...(await Promise.all(projects.slice(start, start + AT_ONCE).map(complete))));
  }
  return completed;
}
