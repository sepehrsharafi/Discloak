import { openDataPortal, PAGE_SIZE, type Query } from "../shared/socrata";

export { quoted } from "../shared/sql";

const portal = openDataPortal("data.cityofnewyork.us");

export const datasets = {
  projects: "w9ak-ipjd",
  zoning: "hgx4-8ukb",
  zoningLots: "2iga-a6mk",
  /** Filings from before 2021, when the city changed systems. */
  olderFilings: "ic3t-wcy2",
  lots: "64uk-42ks",
  registrations: "tesw-yqqr",
  registrationContacts: "feu5-w2e2",
  lobbying: "fmf3-knd8",
} as const;

export const { tablePage, fetchAllRows } = portal;

/** These tables have hundreds of thousands of rows, which takes a little longer. */
export const fetchRows = <Row>(dataset: string, query: Query, timeout = 30_000) =>
  portal.fetchRows<Row>(dataset, { limit: PAGE_SIZE, ...query }, timeout);

/** For the sync, which can wait, and asks again when an answer does not come. */
export const DOWNLOAD = 60_000;

/** So many numbers fit into one question. */
export const IDS_AT_ONCE = 150;
