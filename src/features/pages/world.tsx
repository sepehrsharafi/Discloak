import { cacheLife } from "next/cache";
import { cities } from "@/cities";
import { buildingsByCity, tallestByCity } from "@/cities/project-store";
import type { City } from "@/cities/types";
import { Skyline } from "./skyline";

const TOWERS = 8;

/** Every city with how much it is building, by country. */
export async function world() {
  "use cache";
  cacheLife("days");
  const [counts, tallest] = await Promise.all([buildingsByCity(), tallestByCity(TOWERS)]);
  const listed = cities.map((city) => ({ city, buildings: counts[city.id] ?? 0 }));
  const byCountry = [...Map.groupBy(listed, ({ city }) => city.country)];
  return { tallest, byCountry, buildings: listed.reduce((sum, { buildings }) => sum + buildings, 0) };
}

/** The tallest building of the tallest cities, side by side. */
export async function WorldSkyline() {
  const { tallest } = await world();
  const towers = tallest.map(({ slug, main }) => ({ key: main.city, size: main.floors!, label: main.address, href: `/${main.city}/${slug}` }));
  return <Skyline subject={false} unit="floors" towers={towers} />;
}

export const citiesWith = (what: keyof City["supports"]) => cities.filter(({ supports }) => supports[what]).map(({ name }) => name);
