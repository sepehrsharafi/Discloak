import { SEARCH_TIMEOUT } from "../canada-east/ask-again";

const BASE_URL = "https://opendata.vancouver.ca/api/explore/v2.1/catalog/datasets";

export const datasets = {
  permits: "issued-building-permits",
  addresses: "property-addresses",
} as const;

type Query = { select?: string; where?: string; order_by?: string; limit?: string };

/** A quoted string in the portal's query language. */
export const quoted = (value: string) => `"${value.replace(/["\\]/g, "")}"`;

export const recordsUrl = (dataset: string, query: Query) =>
  `${BASE_URL}/${dataset}/records?${new URLSearchParams(query)}`;

async function ask(url: string, timeout: number) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeout) });
  if (!response.ok) throw new Error(`Vancouver open data answered ${response.status}: ${await response.text()}`);
  return response.json();
}

/** A few records, at most 100. */
export async function fetchRecords<Row>(dataset: string, query: Query): Promise<Row[]> {
  const { results } = (await ask(recordsUrl(dataset, query), SEARCH_TIMEOUT)) as { results: Row[] };
  return results;
}

/** Everything that matches, in one download. The portal is slow, so this can take a minute. */
export const fetchExport = <Row>(dataset: string, query: Query): Promise<Row[]> =>
  ask(`${BASE_URL}/${dataset}/exports/json?${new URLSearchParams(query)}`, 120_000);
