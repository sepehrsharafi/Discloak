import { byFrequency } from "../records";
import type { Lobbying } from "../types";
import { companyPhrase, namesCompany, otherSites } from "../new-york/lobbying";
import { classifyOwner, isCompanyName } from "../new-york/owners";
import { titleCase } from "@/lib/text";
import { INDEPENDENT, isLonePerson, isPerson, nameKey, readableName, shortList, topicsIn } from "../united-states/lobbying";
import { ownerFrom } from "../united-states/owners";
import { namesSite, readWanted, roughNames, type Wanted } from "../united-states/named-addresses";
import { chicago, datasets, quoted } from "./open-data";
import { recordedOwner } from "./owners";

const TIMEOUT = 20_000;

export type ActivityRow = {
  client_name: string;
  lobbyist_id: string;
  period_start: string;
  action_sought?: string;
  department?: string;
};
export type PaymentRow = {
  compensation_id: string;
  client_name: string;
  lobbyist_id: string;
  period_start: string;
  created_date: string;
  compensation_amount: string;
};
export type EmployerRow = { year: string; client_name: string; lobbyist_id: string; employer_name: string; lobbyist_last_name?: string };

/** A bank holds the land for owners who like to stay unknown. It lobbies for itself. */
const LAND_TRUST = /\b(?:LAND TRUST|TITLE|BANK|TRUST (?:CO|COMPANY|NO|NUMBER|DATED))\b/i;

/** What to look for among the clients, or nothing when a name says too little. */
export function phrasesFor(owners: string[], street: string) {
  const companies = owners.filter((name) => isCompanyName(name) && !LAND_TRUST.test(name));
  return [...new Set(companies.map((name) => companyPhrase(name, street)))].filter((phrase) => phrase !== null && phrase !== "CHICAGO") as string[];
}

/** The last amount reported for each lobbyist and quarter. A payment shared by two lobbyists has one number and counts once. */
export function paidByYear(rows: PaymentRow[]) {
  const last = [...Map.groupBy(rows, (row) => `${row.lobbyist_id} ${row.period_start}`).values()].map(
    (group) => group.toSorted((a, b) => b.created_date.localeCompare(a.created_date) || b.compensation_id.localeCompare(a.compensation_id))[0],
  );
  const years = new Map<number, number>();
  for (const row of new Map(last.map((row) => [row.compensation_id, row])).values()) {
    const year = Number(row.period_start.slice(0, 4));
    years.set(year, (years.get(year) ?? 0) + (Number(row.compensation_amount) || 0));
  }
  return years;
}

const OFFICES: [RegExp, string][] = [
  [/^city council|^committees of the city council/i, "City Council"],
  [/^mayors? ?office-/i, "Mayor's Office for People with Disabilities"],
  [/^mayors? ?office/i, "Mayor's Office"],
  [/^dep(?:t|artment) of /i, "Department of "],
];

/** "PLANNING AND DEVELOPMENT" and "CITY COUNCIL/ALDERPERSONS" as people say them. */
export function departmentName(recorded: string) {
  const [pattern, name] = OFFICES.find(([pattern]) => pattern.test(recorded)) ?? [];
  if (name && !name.endsWith(" ")) return name;
  const rest = titleCase(recorded.replace(pattern ?? "", "").replace(/\s*\([^)]*\)/g, ""));
  return name ? name + rest : /\b(?:Board|Commission|Committee|Department|Office|Authority|Clerk|Treasurer)\b/.test(rest) ? rest : `Department of ${rest}`;
}

type Match = { activities: ActivityRow[]; payments: PaymentRow[]; employers: EmployerRow[]; address: string; matchedBy(client: string): Lobbying["matchedBy"] };

/** One entry per client and firm, the largest payments first. */
export function summarize({ activities, payments, employers, address, matchedBy }: Match): Lobbying[] {
  const firmOf = new Map<string, EmployerRow>();
  for (const row of employers) firmOf.set(`${row.year} ${row.lobbyist_id} ${row.client_name}`, row);
  const pairOf = (row: Pick<ActivityRow, "client_name" | "lobbyist_id" | "period_start">) => {
    const known = firmOf.get(`${row.period_start.slice(0, 4)} ${row.lobbyist_id} ${row.client_name}`);
    // A lobbyist who works alone is their own employer.
    const isAlone = !known || isLonePerson(known.employer_name) || nameKey(known.employer_name) === nameKey(known.lobbyist_last_name ?? "");
    // One company signs in several ways: "STERLING BAY LLC", "STERLING BAY, LLC AND ITS AFFILIATES".
    return [readableName(row.client_name), isAlone ? INDEPENDENT : readableName(known.employer_name)].map(nameKey).join("|");
  };
  const paid = Map.groupBy(payments, pairOf);
  return [...Map.groupBy(activities.filter((row) => !isPerson(row.client_name)), pairOf)]
    .map(([pair, rows]): Lobbying => {
      const clients = [...new Set(rows.map((row) => row.client_name))];
      const known = firmOf.get(`${rows[0].period_start.slice(0, 4)} ${rows[0].lobbyist_id} ${rows[0].client_name}`);
      const isAlone = pair.endsWith(`|${INDEPENDENT}`);
      const amounts = paidByYear(paid.get(pair) ?? []);
      const active = new Map(rows.map((row) => [Number(row.period_start.slice(0, 4)), 0]));
      const years = [...new Map([...active, ...amounts])].map(([year, amount]) => ({ year, paid: amount })).sort((a, b) => a.year - b.year);
      const totalPaid = years.reduce((sum, year) => sum + year.paid, 0);
      const actions = rows.map((row) => row.action_sought ?? "");
      return {
        client: readableName(clients[0]),
        firm: isAlone ? INDEPENDENT : readableName(known!.employer_name),
        years: totalPaid > 0 ? years.filter((year) => year.paid > 0) : years,
        totalPaid,
        about: topicsIn(actions),
        sites: shortList(otherSites(actions, address)),
        officesContacted: byFrequency(rows.flatMap((row) => (row.department ? [departmentName(row.department)] : []))),
        matchedBy: clients.every((client) => matchedBy(client) === "address") ? "address" : "company",
        sourceUrl: chicago.tablePage(
          datasets.lobbyingPayments,
          ["compensation_id", "period_start", "client_name", "compensation_amount"],
          `client_name in (${clients.map(quoted).join(",")}) and lobbyist_id in (${[...new Set(rows.map((row) => row.lobbyist_id))].map(quoted).join(",")})`,
        ),
      };
    })
    .sort((a, b) => b.totalPaid - a.totalPaid || b.years.at(-1)!.year - a.years.at(-1)!.year);
}

/** Companies that asked for a permit here as its owner. */
async function permitOwners({ number }: Wanted, lotId?: string) {
  if (!lotId) return [];
  type Row = Partial<Record<`contact_${1 | 2 | 3 | 4}_${"type" | "name"}`, string>>;
  const rows = await chicago.fetchRows<Row>(
    datasets.permits,
    {
      select: [1, 2, 3, 4].flatMap((contact) => [`contact_${contact}_type`, `contact_${contact}_name`]).join(","),
      where: `street_number=${quoted(String(number))} and pin_list like ${quoted(`%${lotId.slice(0, 10)}%`)} and permit_type in ('PERMIT - NEW CONSTRUCTION', 'PERMIT - WRECKING/DEMOLITION')`,
      limit: 100,
    },
    TIMEOUT,
  );
  return rows.flatMap((row) =>
    ([1, 2, 3, 4] as const).flatMap((contact) => (/\bOWNER\b/i.test(row[`contact_${contact}_type`] ?? "") ? (row[`contact_${contact}_name`] ?? []) : [])),
  );
}

const ACTIVITY_COLUMNS = "client_name,lobbyist_id,period_start,action_sought,department";

/** Lobbying that names this address, or the companies behind it. Nothing at all for private owners, and only the address for unknown ones. */
export async function fetchLobbying({ lotId, address }: { lotId?: string; address: string }): Promise<Lobbying[]> {
  const wanted = readWanted(address);
  if (!wanted) return [];
  const recorded = lotId ? await recordedOwner(lotId) : undefined;
  const owner = recorded && ownerFrom(recorded.name, lotId!, "");
  if (owner?.kind === "private") return [];
  const names = owner?.kind === "company" && classifyOwner(recorded!.name) === "company" ? [recorded!.name, ...(await permitOwners(wanted, lotId))] : [];
  const phrases = phrasesFor(names, wanted.name);

  const likeAny = (column: string, values: string[]) => values.map((value) => `upper(${column}) like ${quoted(`%${value.replaceAll(" ", "%")}%`)}`);
  // An owner is often a company named after the building: "4920 N. SHERIDAN LLC".
  const streets = roughNames(wanted).map((name) => `${wanted.number}%${name}`);
  const rough = [...likeAny("action_sought", roughNames(wanted)), ...likeAny("client_name", [...streets, ...phrases])];
  const found = await chicago.fetchRows<ActivityRow>(
    datasets.lobbyingActivities,
    { select: ACTIVITY_COLUMNS, where: rough.join(" or "), limit: 50_000 },
    TIMEOUT,
  );
  const isNamedHere = (client: string) => namesSite(client.replace(/\b(?:LLC|LP|INC|LTD)\b.*$/i, ""), wanted);
  const isCompany = (client: string) => phrases.some((phrase) => namesCompany(client, phrase));
  const here = found.filter((row) => namesSite(row.action_sought ?? "", wanted) || isNamedHere(row.client_name));
  const byAddress = new Set(here.map((row) => row.client_name));
  const clients = [...new Set([...byAddress, ...found.map((row) => row.client_name).filter(isCompany)])].filter((client) => !isPerson(client));
  if (clients.length === 0) return [];

  // Of a client that has many sites, only the quarters count in which it named this one.
  const quarters = new Set(here.map((row) => `${row.client_name} ${row.period_start}`));
  const isWholly = (client: string) => isNamedHere(client) || isCompany(client);
  const counts = (row: Pick<ActivityRow, "client_name" | "period_start">) => isWholly(row.client_name) || quarters.has(`${row.client_name} ${row.period_start}`);
  const where = `client_name in (${clients.map(quoted).join(",")})`;
  const [activities, payments, employers] = await Promise.all([
    chicago.fetchRows<ActivityRow>(datasets.lobbyingActivities, { select: ACTIVITY_COLUMNS, where, limit: 50_000 }, TIMEOUT),
    chicago.fetchRows<PaymentRow>(
      datasets.lobbyingPayments,
      { select: "compensation_id,client_name,lobbyist_id,period_start,created_date,compensation_amount", where, limit: 50_000 },
      TIMEOUT,
    ),
    chicago.fetchRows<EmployerRow>(datasets.lobbyists, { select: "year,client_name,lobbyist_id,employer_name,lobbyist_last_name", where, limit: 50_000 }, TIMEOUT),
  ]);
  return summarize({
    activities: activities.filter(counts),
    payments: payments.filter(counts),
    employers,
    address,
    matchedBy: (client) => (byAddress.has(client) ? "address" : "company"),
  });
}
