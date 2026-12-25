const PORTAL = "https://data.melbourne.vic.gov.au";
const CATALOG = `${PORTAL}/api/explore/v2.1/catalog/datasets`;

export const datasets = {
  developments: "development-activity-monitor",
  permits: "building-permits",
  /** Every building the city counts, once a year. */
  buildings: "buildings-with-name-age-size-accessibility-and-bicycle-facilities",
  /** Outlines with an address and a number, new every week. */
  properties: "property-boundaries",
  /** Every single house number, but from 2021. */
  addresses: "street-addresses",
} as const;

type Query = { select?: string; where?: string; order_by?: string; limit?: string };

/** A quoted string in the portal's query language. */
export const quoted = (value: string) => `"${value.replace(/["\\]/g, "")}"`;

/** The portal's own page of a dataset, narrowed down to a search. */
export const recordPageUrl = (dataset: string, search: string) =>
  `${PORTAL}/explore/dataset/${dataset}/table/?${new URLSearchParams({ q: search })}`;

async function ask(url: string, timeout: number) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeout) });
  if (!response.ok) throw new Error(`Melbourne open data answered ${response.status}: ${await response.text()}`);
  return response.json();
}

/** A few records, at most 100. */
export async function fetchRecords<Row>(dataset: string, query: Query): Promise<Row[]> {
  const { results } = (await ask(`${CATALOG}/${dataset}/records?${new URLSearchParams(query)}`, 10_000)) as {
    results: Row[];
  };
  return results;
}

/** Everything that matches, in one download. */
export const fetchExport = <Row>(dataset: string, query: Query): Promise<Row[]> =>
  ask(`${CATALOG}/${dataset}/exports/json?${new URLSearchParams(query)}`, 120_000);
