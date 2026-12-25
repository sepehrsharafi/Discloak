import type { Lobbying } from "../types";
import { groupBy, isLonePerson, isPerson, nameKey, readableName, shortList, topicsIn } from "../united-states/lobbying";
import { fetchInBatches } from "../new-york/socrata";
import { namesSite, readWanted, roughNames } from "../united-states/named-addresses";
import { austin, datasets, text } from "./open-data";

const TIMEOUT = 20_000;
const REPORTS_PER_REQUEST = 150;
/** Every report repeats the questions of the ones before it, so the newest few say it all. */
const REPORTS_READ = 5;

/** Some lobbyists of a law firm register alone. The city then only knows their own names, which stay out of here. */
const OWN_NAMES = "Lobbyists registered under their own names";

type PropertyRow = { report_id: string; mq_id: string };
export type ReportRow = { report_id: string; registrant_id: string; report_year: string };
export type LobbyistRow = { registrant_id: string; registrant_full_name?: string; registered_by_name?: string; employer?: string };

/** The firm behind a registration, or nothing when only a person is known. */
export function firmOf(row?: LobbyistRow) {
  const names = [row?.registered_by_name, row?.employer, row?.registrant_full_name];
  // People are written "Suttle, Richard, T.".
  return names.find((name) => name && !isLonePerson(name) && !/^[\w'’-]+(?: [\w'’-]+)?, [A-Z][\w.'’-]*(?:,? [A-Z][\w.]*)*$/.test(name));
}

/**
 * One entry per firm, the most recent first. A report lists all of a lobbyist's
 * clients and all of the properties, but not which belongs to which. So a
 * client is only named where the report has a single one.
 */
export function summarize(
  reports: ReportRow[],
  lobbyists: LobbyistRow[],
  onlyClient: Map<string, string>,
  aboutOf: (reportIds: string[]) => string,
): Lobbying[] {
  const byId = new Map(lobbyists.map((row) => [row.registrant_id, row]));
  const entries = reports.map((report) => {
    const client = onlyClient.get(report.report_id);
    return { report, firm: firmOf(byId.get(report.registrant_id)) ?? OWN_NAMES, client: client && !isPerson(client) ? client : undefined };
  });
  return [...groupBy(entries, ({ firm, client }) => `${nameKey(firm)}|${nameKey(client ?? "")}`).values()]
    .map((group): Lobbying => {
      const [{ firm, client }] = group;
      const years = [...new Set(group.map(({ report }) => Number(report.report_year)))].sort((a, b) => a - b);
      return {
        client: client && readableName(client),
        firm: readableName(firm),
        // The city only asks for rough amounts, and not for which property.
        years: years.map((year) => ({ year, paid: 0 })),
        totalPaid: 0,
        about: aboutOf(group.map(({ report }) => report.report_id)),
        sites: shortList([]),
        officesContacted: [],
        matchedBy: "address",
        sourceUrl: austin.tablePage(
          datasets.lobbyingProperties,
          ["report_id", "mq_id", "rp_adr1", "rp_adr2", "rp_city", "rp_zip"],
          `report_id=${text(group.map(({ report }) => report.report_id).sort().at(-1)!)}`,
        ),
      };
    })
    .sort((a, b) => b.years.at(-1)!.year - a.years.at(-1)!.year || b.years.length - a.years.length);
}

export async function fetchLobbying(address: string): Promise<Lobbying[]> {
  const wanted = readWanted(address);
  if (!wanted) return [];
  const rough = roughNames(wanted).map((name) => `upper(rp_adr1) like ${text(`%${name.replaceAll(" ", "%")}%`)}`).join(" or ");
  const locations = await austin.fetchRows<{ rp_adr1: string }>(
    datasets.lobbyingProperties,
    { select: "distinct rp_adr1", where: rough, limit: 20_000 },
    TIMEOUT,
  );
  // 500 Congress Avenue and 500 South Congress Avenue are different places, so the direction has to be right.
  const here = locations.map((row) => row.rp_adr1).filter((location) => namesSite(location, wanted));
  if (here.length === 0) return [];
  const properties = await austin.fetchRows<PropertyRow>(
    datasets.lobbyingProperties,
    { select: "distinct report_id,mq_id", where: `rp_adr1 in (${here.map(text).join(",")})`, limit: 50_000 },
    TIMEOUT,
  );
  const ids = [...new Set(properties.map((row) => row.report_id))];
  const inReports = (batch: string[]) => `report_id in (${batch.map(text).join(",")})`;
  const [reports, lobbyists, employers, single] = await Promise.all([
    fetchInBatches(
      ids,
      (batch) =>
        austin.fetchRows<ReportRow>(datasets.lobbyingReports, { select: "report_id,registrant_id,report_year", where: inReports(batch), limit: 1000 }, TIMEOUT),
      REPORTS_PER_REQUEST,
    ),
    austin.fetchRows<LobbyistRow>(
      datasets.lobbyists,
      { select: "registrant_id,registrant_full_name,registered_by_name", where: "registrant_id is not null", limit: 5000 },
      TIMEOUT,
    ),
    austin.fetchRows<LobbyistRow>(datasets.lobbyistEmployers, { select: "registrant_id,employer", where: "employer is not null", limit: 5000 }, TIMEOUT),
    fetchInBatches(
      ids,
      (batch) =>
        austin.fetchRows<{ report_id: string; people: string; client?: string }>(
          datasets.lobbyingClients,
          {
            select: "report_id,count(distinct client_id) as clients,max(client_last_name) as client,max(client_first_name) as people",
            where: inReports(batch),
            group: "report_id having clients = 1",
            limit: 1000,
          },
          TIMEOUT,
        ),
      REPORTS_PER_REQUEST,
    ),
  ]);
  const employerOf = new Map(employers.map((row) => [row.registrant_id, row.employer]));
  const questions = await questionsIn(properties);
  return summarize(
    reports,
    lobbyists.map((row) => ({ ...row, employer: employerOf.get(row.registrant_id) })),
    // A client with a first name is a person.
    new Map(single.flatMap((row) => (row.client && !row.people ? [[row.report_id, row.client] as const] : []))),
    (reportIds) => topicsIn(reportIds.flatMap((id) => questions.get(id) ?? [])),
  );
}

/** What the lobbyists wanted from the city for this property, by report. */
async function questionsIn(properties: PropertyRow[]) {
  const rows = [...properties].sort((a, b) => b.report_id.localeCompare(a.report_id));
  // Reports of one lobbyist are not told apart yet, so a few more are read than needed.
  const wanted = rows.slice(0, REPORTS_READ * 100);
  const found = await fetchInBatches(
    wanted.map((row) => `${row.report_id}_${row.mq_id}`),
    (batch) =>
      austin.fetchRows<{ report_id: string; mq_desc?: string }>(
        datasets.lobbyingQuestions,
        { select: "report_id,mq_desc", where: `row_id in (${batch.map(text).join(",")})`, limit: 1000 },
        TIMEOUT,
      ),
    REPORTS_PER_REQUEST,
  );
  return new Map([...groupBy(found, (row) => row.report_id)].map(([id, group]) => [id, group.map((row) => row.mq_desc ?? "")]));
}
