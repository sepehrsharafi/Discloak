import { request } from "./request";

/** Vancouver, Melbourne and Paris publish through Opendatasoft, each on its own address. */

type Query = { select?: string; where?: string; order_by?: string; limit?: string };

/** A quoted string in the portal's query language. */
export const quoted = (value: string) => `"${value.replace(/["\\]/g, "")}"`;

export function opendatasoft(host: string) {
  const urlOf = (dataset: string, path: string, query: Query) =>
    `https://${host}/api/explore/v2.1/catalog/datasets/${dataset}/${path}?${new URLSearchParams(query)}`;

  const recordsUrl = (dataset: string, query: Query) => urlOf(dataset, "records", query);

  /** A few records, at most 100. */
  async function fetchRecords<Row>(dataset: string, query: Query): Promise<Row[]> {
    const response = await request(recordsUrl(dataset, query), { timeout: 10_000 });
    return ((await response.json()) as { results: Row[] }).results;
  }

  /** Everything that matches, in one download. Some portals take a minute for it. */
  async function fetchExport<Row>(dataset: string, query: Query): Promise<Row[]> {
    return (await request(urlOf(dataset, "exports/json", query), { timeout: 120_000 })).json();
  }

  return { recordsUrl, fetchRecords, fetchExport };
}
