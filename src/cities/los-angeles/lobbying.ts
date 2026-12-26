import { byFrequency } from "../records";
import type { Lobbying } from "../types";
import {
  INDEPENDENT, isLonePerson, isPerson, nameKey, officeName, shortList, topicsIn,
} from "../united-states/lobbying";
import { namesSite, readWanted, roughNames, type Wanted } from "../united-states/named-addresses";
import { datasets, losAngeles, quoted } from "./open-data";
import { fetchListed } from "./places";

const TIMEOUT = 20_000;

export type ProjectRow = {
  lobbying_firm: string;
  client_last_name: string;
  /** Set when the client is a person. */
  client_first_name?: string;
  report_year: string;
  report_quarter: string;
  project?: string;
  project_location: string;
  city_agencies_lobbied?: string;
};
export type PaymentRow = Pick<ProjectRow, "lobbying_firm" | "client_last_name" | "report_year" | "report_quarter"> & {
  amount_paid?: string;
  lobbying_firm_quarterly_report?: { url: string };
};

const PROJECT_COLUMNS =
  "lobbying_firm,client_last_name,client_first_name,report_year,report_quarter,project,project_location,city_agencies_lobbied";
const LINKED_COLUMNS = ["report_year", "report_quarter", "lobbying_firm", "client_last_name", "amount_paid", "lobbying_firm_quarterly_report"];

/** Other cities have the same streets. */
const ANOTHER_CITY =
  /\b(?:beverly hills|santa monica|west hollywood|culver city|burbank|glendale|pasadena|inglewood|long beach|torrance|compton|vernon|el segundo|malibu|universal city|marina del rey|minneapolis|sacramento)\b/i;

const pairKey = (row: Pick<ProjectRow, "lobbying_firm" | "client_last_name">) => `${nameKey(row.lobbying_firm)}|${nameKey(row.client_last_name)}`;
const quarterOf = (row: Pick<ProjectRow, "report_year" | "report_quarter">) => `${row.report_year} ${row.report_quarter}`;
const documentOf = (row: PaymentRow) => Number(row.lobbying_firm_quarterly_report?.url.match(/\d+$/)?.[0] ?? 0);

/**
 * What a client paid a firm in one quarter. A firm corrects a report by filing
 * another one, so only the last with an amount counts. Its lobbyists file too,
 * but without amounts.
 */
export function paidInQuarter(rows: PaymentRow[]) {
  const withAmount = rows.filter((row) => row.amount_paid !== undefined);
  const last = Math.max(...withAmount.map(documentOf));
  const amounts = new Set(withAmount.filter((row) => documentOf(row) === last).map((row) => Number(row.amount_paid) || 0));
  return [...amounts].reduce((sum, amount) => sum + amount, 0);
}

/** "10201 W. Pico Blvd., Los Angeles, CA 90067" without the city. Empty for "N/A". */
export const siteName = (location: string) =>
  /\d/.test(location) ? location.replace(/,?\s*(?:Los Angeles|L\.?A\.?)?,?\s*(?:CA|California)?,?\s*\d{5}(?:-\d{4})?\s*$/i, "").replace(/,?\s*Los Angeles(?:, CA)?\.?$/i, "").trim() : "";

/** One entry per client and firm, the largest payments first. `all` are the projects in the same reports. */
export function summarize(matched: ProjectRow[], all: ProjectRow[], payments: PaymentRow[], isHere: (location: string) => boolean): Lobbying[] {
  const [projects, paid] = [Map.groupBy(all, pairKey), Map.groupBy(payments, pairKey)];
  return [...Map.groupBy(matched.filter((row) => !row.client_first_name && !isPerson(row.client_last_name)), pairKey)]
    .map(([key, rows]): Lobbying => {
      const quarters = new Set(rows.map(quarterOf));
      const years = new Map<number, number>([...quarters].map((quarter) => [Number(quarter.slice(0, 4)), 0]));
      const inQuarters = (paid.get(key) ?? []).filter((row) => quarters.has(quarterOf(row)));
      for (const [quarter, group] of Map.groupBy(inQuarters, quarterOf)) {
        const year = Number(quarter.slice(0, 4));
        if (group.some((row) => row.amount_paid !== undefined)) years.set(year, years.get(year)! + paidInQuarter(group));
      }
      const byYear = [...years].map(([year, amount]) => ({ year, paid: Math.round(amount * 100) / 100 })).sort((a, b) => a.year - b.year);
      const totalPaid = Math.round(byYear.reduce((sum, { paid }) => sum + paid, 0) * 100) / 100;
      const others = (projects.get(key) ?? []).filter((row) => quarters.has(quarterOf(row)) && !isHere(row.project_location));
      const offices = rows.flatMap((row) => (row.city_agencies_lobbied ?? "").split("|")).map((office) => office.trim());
      const [{ lobbying_firm: firm, client_last_name: client }] = rows;
      return {
        client: client.trim(),
        firm: isLonePerson(firm) ? INDEPENDENT : firm.trim(),
        years: totalPaid > 0 ? byYear.filter(({ paid }) => paid > 0) : byYear,
        totalPaid,
        about: topicsIn(rows.map((row) => row.project ?? "")),
        sites: shortList(others.map((row) => siteName(row.project_location)).filter(Boolean)),
        officesContacted: byFrequency(offices.filter((office) => office && !/^(?:none|any city)/i.test(office)).map(officeName)),
        matchedBy: "address",
        sourceUrl: losAngeles.tablePage(
          datasets.lobbyingPayments,
          isLonePerson(firm) ? LINKED_COLUMNS.filter((column) => column !== "lobbying_firm") : LINKED_COLUMNS,
          // A person's name stays out of the link as well.
          `${isLonePerson(firm) ? "" : `lobbying_firm=${quoted(firm)} and `}client_last_name=${quoted(client)} and report_year in (${[...years.keys()].map((year) => quoted(String(year))).join(",")})`,
        ),
      };
    })
    .sort((a, b) => b.totalPaid - a.totalPaid || b.years.at(-1)!.year - a.years.at(-1)!.year);
}

/** Whether the same number is on the same street in another direction: 1200 North and 1200 South Grand Avenue. */
async function hasTwin(wanted: Wanted) {
  const names = roughNames(wanted);
  const listed = await fetchListed(`hse_nbr=${wanted.number} and (${names.map((name) => `str_nm=${quoted(name)}`).join(" or ")})`, 50);
  const directions = listed.flatMap(({ number, street }) => readWanted(`${number} ${street}`)?.direction ?? []);
  return new Set([wanted.direction, ...directions]).size > 1;
}

/** Everything lobbyists reported about this address. The city does not say who owns it, so there is no other way in. */
export async function fetchLobbying(address: string): Promise<Lobbying[]> {
  const wanted = readWanted(address);
  if (!wanted) return [];
  const rough = roughNames(wanted).map((name) => `upper(project_location) like ${quoted(`%${name.replaceAll(" ", "%")}%`)}`).join(" or ");
  const [locations, twin] = await Promise.all([
    losAngeles.fetchRows<{ project_location: string }>(datasets.lobbyingProjects, { select: "distinct project_location", where: rough, limit: 20_000 }, TIMEOUT),
    hasTwin(wanted),
  ]);
  const isHere = (location: string) => !ANOTHER_CITY.test(location) && namesSite(location, wanted, !twin);
  const here = locations.map((row) => row.project_location).filter(isHere);
  if (here.length === 0) return [];
  const matched = await losAngeles.fetchRows<ProjectRow>(
    datasets.lobbyingProjects,
    { select: PROJECT_COLUMNS, where: `project_location in (${here.map(quoted).join(",")})`, limit: 50_000 },
    TIMEOUT,
  );
  const pairs = new Map(matched.filter((row) => !row.client_first_name).map((row) => [`${row.lobbying_firm}|${row.client_last_name}`, row]));
  if (pairs.size === 0) return [];
  const samePairs = [...pairs.values()]
    .map((row) => `(lobbying_firm=${quoted(row.lobbying_firm)} and client_last_name=${quoted(row.client_last_name)})`)
    .join(" or ");
  const [all, payments] = await Promise.all([
    losAngeles.fetchRows<ProjectRow>(
      datasets.lobbyingProjects,
      { select: `distinct ${PROJECT_COLUMNS}`, where: `(${samePairs}) and project_location is not null`, limit: 50_000 },
      TIMEOUT,
    ),
    losAngeles.fetchRows<PaymentRow>(
      datasets.lobbyingPayments,
      { select: "lobbying_firm,client_last_name,report_year,report_quarter,amount_paid,lobbying_firm_quarterly_report", where: samePairs, limit: 50_000 },
      TIMEOUT,
    ),
  ]);
  return summarize(matched, all, payments, isHere);
}
