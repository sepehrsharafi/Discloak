import type { Area } from "@/cities/project-store";
import type { City } from "@/cities/types";
import { joinList } from "./text";

type Named = Pick<City, "name" | "famousDistricts">;

/** "Brooklyn", "12e arrondissement, Paris" or just "Vancouver". */
export function districtName({ name, famousDistricts }: Named, district: string) {
  return famousDistricts || district === name ? district : `${district}, ${name}`;
}

/** "Boerum Hill, Brooklyn", or "LaSalle, Montréal" where the district is one neighborhood. */
export function areaTitle(city: Named, { parts, district }: Pick<Area, "parts" | "district">) {
  return `${joinList(parts)}, ${parts.includes(district) ? city.name : districtName(city, district)}`;
}
