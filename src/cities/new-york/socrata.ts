const PORTAL = "https://data.cityofnewyork.us";
const PAGE_SIZE = 50_000;

export const datasets = {
  projects: "w9ak-ipjd",
  zoning: "hgx4-8ukb",
  zoningLots: "2iga-a6mk",
  /** Filings from before 2021, when the city changed systems. */
  olderFilings: "ic3t-wcy2",
  workWindows: "g76y-dcqj",
  lots: "64uk-42ks",
  registrations: "tesw-yqqr",
  registrationContacts: "feu5-w2e2",
  lobbying: "fmf3-knd8",
} as const;

export type Query = {
  select: string;
  where: string;
  order?: string;
  limit?: number;
  offset?: number;
};

export function queryUrl(dataset: string, query: Query) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.set(`$${key}`, String(value));
  }
  return `${PORTAL}/resource/${dataset}.json?${params}`;
}

/** The same rows as a table on the city's own site, for people to read. */
export function tableUrl(dataset: string, { select, where, order }: Pick<Query, "select" | "where" | "order">) {
  const query = `SELECT ${select.replaceAll(",", ", ")} WHERE ${where}${order ? ` ORDER BY ${order}` : ""}`;
  return `${PORTAL}/d/${dataset}/explore/query/${encodeURIComponent(query)}/page/filter`;
}

export async function fetchRows<Row>(dataset: string, query: Query): Promise<Row[]> {
  const token = process.env.SOCRATA_APP_TOKEN;
  const response = await fetch(queryUrl(dataset, { limit: PAGE_SIZE, ...query }), {
    headers: token ? { "X-App-Token": token } : undefined,
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    throw new Error(`${dataset} answered ${response.status}: ${await response.text()}`);
  }
  return response.json();
}

export async function fetchAllRows<Row>(dataset: string, query: Query): Promise<Row[]> {
  const rows: Row[] = [];
  for (;;) {
    const page = await fetchRows<Row>(dataset, {
      order: ":id",
      ...query,
      limit: PAGE_SIZE,
      offset: rows.length,
    });
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

/** How many requests the city gets from us at once. */
const AT_ONCE = 6;

/** Asks for many ids in small batches, so the URL stays within limits. */
export async function fetchInBatches<Row>(
  ids: string[],
  request: (batch: string[]) => Promise<Row[]>,
  batchSize = 150,
) {
  const batches: string[][] = [];
  for (let i = 0; i < ids.length; i += batchSize) batches.push(ids.slice(i, i + batchSize));
  const rows: Row[] = [];
  for (let i = 0; i < batches.length; i += AT_ONCE) {
    rows.push(...(await Promise.all(batches.slice(i, i + AT_ONCE).map(request))).flat());
  }
  return rows;
}

/** A quoted SoQL string. */
export const text = (value: string) => `'${value.replaceAll("'", "''")}'`;
