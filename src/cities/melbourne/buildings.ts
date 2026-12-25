import { datasets, fetchExport } from "./open-data";

/** A building younger than this is not what a new plan wants to change. */
const RECENT_YEARS = 10;

type BuildingRow = {
  census_year: string;
  property_id: string;
  base_property_id: string;
  number_of_floors_above_ground: number | null;
  construction_year: string | null;
  predominant_space_use: string | null;
};

const COLUMNS: (keyof BuildingRow)[] = [
  "census_year", "property_id", "base_property_id", "number_of_floors_above_ground", "construction_year",
  "predominant_space_use",
];

/** Floors of the tallest older building per property, from the city's yearly count. */
export function tallestBuildings(rows: BuildingRow[], year: number) {
  const tallest = new Map<string, number>();
  for (const row of rows) {
    const floors = row.number_of_floors_above_ground ?? 0;
    if (!floors || Number(row.construction_year) > year - RECENT_YEARS) continue;
    if (/under construction|demolition/i.test(row.predominant_space_use ?? "")) continue;
    for (const property of [row.property_id, row.base_property_id]) {
      tallest.set(property, Math.max(floors, tallest.get(property) ?? 0));
    }
  }
  return tallest;
}

export async function downloadTallestBuildings(year: number) {
  const rows = await fetchExport<BuildingRow>(datasets.buildings, {
    select: COLUMNS.join(","),
    where: `census_year >= date'${year - 2}'`,
  });
  // The count of a year only comes out in the next one.
  const newest = rows.reduce((latest, { census_year }) => (census_year > latest ? census_year : latest), "");
  return tallestBuildings(rows.filter((row) => row.census_year === newest), year);
}
