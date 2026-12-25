import type { ListedProject, Place } from "@/cities/types";
import { distanceBetween } from "@/lib/geo";
import { sizeOf } from "@/lib/size";
import { addressKey } from "@/photos/address-key";
import { kinds } from "@/features/explore/view-state";

/** Meters. The same address can exist in two boroughs. */
const SAME_PLACE = 300;

/** "200-202 beacon st" starts at 200. In New York, "34-19" is one number and not a row of them. */
function firstNumber(key: string, city: string) {
  const [, first, last, street] = key.match(/^(\d+)[a-z]?-(\d+)[a-z]?( .+)$/) ?? [];
  return first && city !== "new-york" && Number(last) > Number(first) ? first + street : key;
}

/** What is planned or under way at exactly this address, the most telling first. A tower says more than what it replaces. */
export function projectsHere(place: Place, projects: ListedProject[]) {
  const key = addressKey(place.label);
  const isHere = (project: ListedProject) => {
    if (place.lotId && project.lotId === place.lotId) return true;
    const other = addressKey(project.address);
    return Boolean(
      key && other && firstNumber(key, project.city) === firstNumber(other, project.city) && distanceBetween(place, project) < SAME_PLACE,
    );
  };
  return projects
    .filter(isHere)
    .sort((a, b) => kinds.indexOf(a.kind) - kinds.indexOf(b.kind) || (sizeOf(b)?.value ?? 0) - (sizeOf(a)?.value ?? 0));
}
