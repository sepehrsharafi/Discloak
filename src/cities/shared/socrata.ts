import { request } from "./request";
import { quoted } from "./sql";

/** Many American cities publish through Socrata, and so do Calgary and Edmonton, each on its own address. */

/** The most that comes at once. */
export const PAGE_SIZE = 50_000;

export type Query = {
  select: string;
  where: string;
  group?: string;
  order?: string;
  limit?: number;
  offset?: number;
};

export function openDataPortal(host: string) {
  function queryUrl(dataset: string, query: Query) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) params.set(`$${key}`, String(value));
    }
    return `https://${host}/resource/${dataset}.json?${params}`;
  }

  /** The portal's own table, limited to these columns and rows. Opens without an account. */
  function tablePage(dataset: string, columns: readonly string[], where: string, order?: string) {
    const query = `SELECT ${columns.join(", ")} WHERE ${where}${order ? ` ORDER BY ${order}` : ""}`;
    return `https://${host}/d/${dataset}/explore/query/${encodeURIComponent(query).replaceAll("'", "%27")}/page/filter`;
  }

  /** The same with one record in it. */
  const recordPage = (dataset: string, columns: readonly string[], id: { column: string; value: string }) =>
    tablePage(dataset, columns, `${id.column} = ${quoted(id.value)}`);

  async function fetchRows<Row>(dataset: string, query: Query, timeout = 10_000): Promise<Row[]> {
    const token = process.env.SOCRATA_APP_TOKEN;
    const headers = token ? { "X-App-Token": token } : undefined;
    const response = await request(queryUrl(dataset, query), { headers, timeout });
    return response.json();
  }

  async function fetchAllRows<Row>(dataset: string, query: Query): Promise<Row[]> {
    const rows: Row[] = [];
    for (;;) {
      const page = await fetchRows<Row>(
        dataset,
        { order: ":id", ...query, limit: PAGE_SIZE, offset: rows.length },
        60_000,
      );
      rows.push(...page);
      if (page.length < PAGE_SIZE) return rows;
    }
  }

  return { recordPage, tablePage, fetchRows, fetchAllRows };
}
