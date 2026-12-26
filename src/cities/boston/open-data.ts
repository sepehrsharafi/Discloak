import { fetchSql } from "../shared/ckan";

const PAGE_SIZE = 32_000;

/** Tables on the city's data portal. */
export const tables = {
  permits: "6ddcd912-32a0-43df-9908-63574f8c7e77",
  /** The larger projects, which the planning board has to approve. */
  developments: "32e3dc10-182d-4f51-bbd9-4c28b525f1ed",
  /** The same addresses as in `ADDRESSES`, to look up many at once. */
  addresses: "6d6cfc99-6f26-4974-bbb3-17b5dbad49a9",
  /** Replaced by a new table every year. */
  assessments: "ee73430d-96c0-423e-ad21-c4cfb54c8961",
} as const;

/** Every address in the city, with one entry per apartment. */
export const ADDRESSES = "https://gisportal.boston.gov/arcgis/rest/services/SAM/Live_SAM_Address/FeatureServer/0";

/** Every row that matches, page by page. */
export async function fetchTable<Row>(table: string, columns: readonly string[], where: string): Promise<Row[]> {
  const rows: Row[] = [];
  for (;;) {
    const page = await fetchSql<Row>(
      "boston",
      `SELECT ${columns.map((column) => `"${column}"`).join(",")} FROM "${table}" WHERE ${where} ORDER BY "_id" LIMIT ${PAGE_SIZE} OFFSET ${rows.length}`,
    );
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}
