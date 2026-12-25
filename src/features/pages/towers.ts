import { nearestPages, type ProjectPage } from "@/cities/project-store";
import { biggestOf, type SizeUnit } from "@/lib/size";

const NEIGHBORS = 6;

/** The nearest other buildings that can stand beside this one, measured the same way. */
export async function neighborsOf(city: string, page: ProjectPage, count: number) {
  const unit: SizeUnit = page.main.floors ? "floors" : "homes";
  const { lat, lon } = page.main;
  const neighbors = (await nearestPages(city, page.slug, { lat, lon }, NEIGHBORS)).filter((near) => near.page.main[unit]);
  return { unit, neighbors: neighbors.slice(0, count) };
}

/** The biggest buildings, the first one biggest of all. */
export function biggestPages(pages: ProjectPage[], count: number) {
  const unit = biggestOf(pages.map(({ main }) => main))?.unit ?? "floors";
  const sizeOf = ({ main }: ProjectPage) => main[unit] ?? 0;
  return { unit, pages: pages.filter(sizeOf).toSorted((a, b) => sizeOf(b) - sizeOf(a)).slice(0, count) };
}
