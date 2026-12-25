import { request } from "../canada-east/request";

const PORTAL = "https://data.boston.gov/api/3/action";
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

export async function fetchSql<Row>(sql: string, timeout = 60_000): Promise<Row[]> {
  const response = await request(`${PORTAL}/datastore_search_sql?${new URLSearchParams({ sql })}`, { timeout });
  const { result } = (await response.json()) as { result: { records: Row[] } };
  return result.records;
}

/** Every row that matches, page by page. */
export async function fetchTable<Row>(table: string, columns: readonly string[], where: string): Promise<Row[]> {
  const rows: Row[] = [];
  for (;;) {
    const page = await fetchSql<Row>(
      `SELECT ${columns.map((column) => `"${column}"`).join(",")} FROM "${table}" WHERE ${where} ORDER BY "_id" LIMIT ${PAGE_SIZE} OFFSET ${rows.length}`,
    );
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

/** A quoted SQL string. */
export const text = (value: string) => `'${value.replaceAll("'", "''")}'`;

/** The public record of one permit, limited to columns without names. */
export function recordUrl(table: string, match: Record<string, string>, fields: readonly string[]) {
  const params = new URLSearchParams({ resource_id: table, filters: JSON.stringify(match), fields: fields.join(",") });
  return `${PORTAL}/datastore_search?${params}`;
}
