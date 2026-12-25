/**
 * The Planning London Datahub: every planning application in London, kept by
 * the Greater London Authority and filled by the boroughs. It is an
 * Elasticsearch server with open guest access, described here:
 * https://www.london.gov.uk/programmes-strategies/planning/digital-planning/planning-london-datahub
 */
const APPLICATIONS = "https://planningdata.london.gov.uk/api-guest/applications";
/** The header every guest sends, as printed in the public guide. It is not a secret. */
const GUEST = { "X-API-AllowRequest": "be2rmRnt&" };
const PAGE_SIZE = 10_000;

export type Search = {
  query: object;
  _source: readonly string[];
  size?: number;
  sort?: object[];
  collapse?: object;
};

type Hit<Row> = { _source: Row; sort?: unknown[] };

async function ask<Row>(search: Search & { search_after?: unknown[] }, timeout: number): Promise<Hit<Row>[]> {
  const response = await fetch(`${APPLICATIONS}/_search`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...GUEST },
    body: JSON.stringify(search),
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw new Error(`Planning London Datahub answered ${response.status}: ${await response.text()}`);
  const { hits } = (await response.json()) as { hits: { hits: Hit<Row>[] } };
  return hits.hits;
}

export const findApplications = async <Row>(search: Search) =>
  (await ask<Row>(search, 10_000)).map((hit) => hit._source);

/** Page by page. The order has to be the same every time, so it goes by id. */
export async function downloadApplications<Row>(search: Pick<Search, "query" | "_source">): Promise<Row[]> {
  const rows: Row[] = [];
  let last: unknown[] | undefined;
  for (;;) {
    const page = await ask<Row>({ ...search, size: PAGE_SIZE, sort: [{ id: "asc" }], search_after: last }, 60_000);
    rows.push(...page.map((hit) => hit._source));
    if (page.length < PAGE_SIZE) return rows;
    last = page.at(-1)?.sort;
  }
}

/** The raw record of one application, limited to these columns. */
export const recordUrl = (id: string, columns: readonly string[]) =>
  `${APPLICATIONS}/_source/${encodeURIComponent(id)}?_source_includes=${columns.join(",")}`;
