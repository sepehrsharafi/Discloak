import { request } from "./request";

/** Toronto, Montréal and a few American cities publish through CKAN. */

const PAGE_SIZE = 32_000;

export const portals = {
  // Not a slip: open.toronto.ca itself loads its data and downloads from this address, and has none of its own.
  toronto: "https://ckan0.cf.opendata.inter.prod-toronto.ca",
  montreal: "https://donnees.montreal.ca",
  sanAntonio: "https://data.sanantonio.gov",
  pittsburgh: "https://data.wprdc.org",
} as const;

type Portal = keyof typeof portals;

export type Query = {
  fields: readonly string[];
  /** Exact values, any of them. */
  filters?: Record<string, readonly (string | number)[]>;
};

async function call<Row>(portal: Portal, action: string, body: object, timeout = 60_000): Promise<Row[]> {
  const response = await request(`${portals[portal]}/api/3/action/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    timeout,
  });
  const { result } = (await response.json()) as { result: { records: Row[] } };
  return result.records;
}

/** Every record that matches, page by page. */
export async function fetchRecords<Row>(portal: Portal, resource: string, query: Query): Promise<Row[]> {
  const rows: Row[] = [];
  for (;;) {
    const page = await call<Row>(portal, "datastore_search", {
      resource_id: resource,
      ...query,
      sort: "_id",
      limit: PAGE_SIZE,
      offset: rows.length,
    });
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

/** Montréal also answers SQL. Toronto has it switched off. */
export const fetchSql = <Row>(sql: string, timeout?: number) => call<Row>("montreal", "datastore_search_sql", { sql }, timeout);

/** A quoted SQL string. */
export const text = (value: string) => `'${value.replaceAll("'", "''")}'`;

/**
 * A public link to one of Toronto's records, limited to the columns named. The
 * portal's tables are easier to read, but always show builders and contacts,
 * who are often private people.
 */
export function torontoRecordUrl(resource: string, match: Record<string, string>, fields: readonly string[]) {
  const params = new URLSearchParams({ resource_id: resource, q: JSON.stringify(match), fields: fields.join(",") });
  return `${portals.toronto}/api/3/action/datastore_search?${params}`;
}

/** The same for the other portals. */
export function recordUrl(portal: Portal, resource: string, match: Record<string, string>, fields: readonly string[]) {
  const params = new URLSearchParams({ resource_id: resource, filters: JSON.stringify(match), fields: fields.join(",") });
  return `${portals[portal]}/api/3/action/datastore_search?${params}`;
}
