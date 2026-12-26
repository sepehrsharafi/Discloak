import { request } from "../shared/request";

export { quoted } from "../shared/sql";

const DATABASE = "https://phl.carto.com/api/v2/sql";

export const queryUrl = (sql: string) => `${DATABASE}?${new URLSearchParams({ q: sql })}`;

export async function fetchSql<Row>(sql: string, timeout = 60_000): Promise<Row[]> {
  const response = await request(queryUrl(sql), { timeout });
  const { rows } = (await response.json()) as { rows: Row[] };
  return rows;
}
