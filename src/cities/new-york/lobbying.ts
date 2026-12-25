import type { Lobbying } from "../types";
import { joinList, titleCase } from "@/lib/text";
import { boroughOf, splitLotId } from "./lots";
import { classifyOwner, hasNoOwner, isCompanyName, joinBrokenLine, recordedOwner } from "./owners";
import { datasets, fetchRows, tableUrl, text } from "./socrata";
import { findAddresses, normalizeStreet } from "./streets";

export type FilingRow = {
  periodic_id: string;
  report_year: string;
  client_name: string;
  client_po?: string;
  lobbyist_name: string;
  lobbyist_po?: string;
  lobbyist_employees?: string;
  lobbyist_activities?: string;
  periodic_activities?: string;
  lobbyist_targets?: string;
  compensation_total?: string;
};

const FILING_COLUMNS =
  "periodic_id,report_year,client_name,client_po,lobbyist_name,lobbyist_po,lobbyist_employees," +
  "lobbyist_activities,periodic_activities,lobbyist_targets,compensation_total";

const activitiesOf = (row: FilingRow) => [row.lobbyist_activities ?? "", row.periodic_activities ?? ""];

/* ---------- Matching by address ---------- */

const STREET_TYPES = new Set(
  "ST AVE RD PL BLVD DR LN CT PKWY TER SQ HWY TPKE PLAZA N S E W OF THE".split(" "),
);
const ORDINALS = "FIRST SECOND THIRD FOURTH FIFTH SIXTH SEVENTH EIGHTH NINTH TENTH ELEVENTH TWELFTH".split(" ");

function splitAddress(address: string) {
  const [, houseNumber, street] = address.split(",")[0].trim().match(/^(\d[\dA-Z-]*)\s+(.+)$/i) ?? [];
  return houseNumber ? { houseNumber: houseNumber.toUpperCase(), street: normalizeStreet(street) } : null;
}

/** Whether a text names exactly this address: "376 Main St" does not name "76 Main Street". */
export function namesAddress(content: string, address: string, borough: string) {
  const wanted = ` ${normalizeStreet(address.split(",")[0])} `;
  const parts = content.split(/[,;:()]/).map((part) => ` ${normalizeStreet(part)} `);
  return parts.some((part, index) => {
    const at = part.indexOf(wanted);
    if (at < 0) return false;
    const after = part.slice(at + wanted.length);
    // "200 Park Avenue South" is not "200 Park Avenue".
    if (/^[NSEW] /.test(after)) return false;
    // The same address exists in several boroughs. Trust the one the text names.
    const named = `${after}${parts[index + 1] ?? ""}`.match(/MANHATTAN|BRONX|BROOKLYN|QUEENS|STATEN ISLAND/);
    return !named || named[0] === borough.toUpperCase();
  });
}

/** A rough filter for the dataset. `namesAddress` makes the real decision. */
function addressFilter(address: string) {
  const parts = splitAddress(address);
  const word = parts?.street
    .split(" ")
    .filter((part) => !STREET_TYPES.has(part))
    .sort((a, b) => b.length - a.length)[0];
  if (!parts || !word) return null;
  const spellings = [word, ORDINALS[Number(word) - 1]].filter(Boolean);
  return spellings
    .flatMap((spelling) =>
      ["lobbyist_activities", "periodic_activities"].map(
        (column) => `upper(${column}) like ${text(`%${parts.houseNumber}%${spelling}%`)}`,
      ),
    )
    .join(" or ");
}

/* ---------- Matching by company ---------- */

const LEGAL_FORMS = new Set("LLC LLP LP LTD LIMITED INC INCORPORATED CORP CORPORATION CO COMPANY PLLC PC HDFC".split(" "));

/** Words too common to tell one company from another. */
const COMMON_WORDS = new Set(
  (
    "REALTY REAL ESTATE HOLDING HOLDINGS DEVELOPMENT DEVELOPERS DEVELOPER GROUP MANAGEMENT MGMT PROPERTY PROPERTIES " +
    "PARTNERS PARTNERSHIP ASSOCIATES ASSOCIATION ENTERPRISES EQUITIES VENTURE VENTURES INVESTMENT INVESTMENTS INVESTORS " +
    "CAPITAL FUND TRUST BUILDING BUILDINGS BUILDERS CONSTRUCTION OWNER OWNERS TENANTS APARTMENTS HOUSING HOUSE HOUSES HOMES " +
    "CONDOMINIUM CONDO RESIDENCES RESIDENTIAL COMMERCIAL LAND SITE TOWER TOWERS PLAZA PARK CENTER GARDENS TERRACE SQUARE " +
    "SERVICES SOLUTIONS INTERNATIONAL NATIONAL AMERICAN GLOBAL GENERAL FIRST NEW YORK NYC CITY STATE URBAN COMMUNITY " +
    "THE OF AND AT IN ON FOR BY GREATER NORTH SOUTH EAST WEST UPPER LOWER DOWNTOWN MIDTOWN " +
    "MANHATTAN BROOKLYN BRONX QUEENS STATEN ISLAND LONG HARLEM CHELSEA TRIBECA SOHO WILLIAMSBURG GREENPOINT BUSHWICK " +
    "FLATBUSH ASTORIA FLUSHING JAMAICA CORONA ELMHURST RIDGEWOOD GOWANUS DUMBO HUNTS POINT BAY RIDGE HILL HEIGHTS SLOPE " +
    "BROADWAY MADISON LEXINGTON AMSTERDAM COLUMBUS HUDSON GREENWICH BOWERY CANAL WALL WATER FULTON ATLANTIC BEDFORD " +
    "NOSTRAND MYRTLE OCEAN KINGS EASTERN NORTHERN JEROME WEBSTER FORDHAM TREMONT GRAND UNION COURT SCHERMERHORN LIVINGSTON"
  ).split(" "),
);

const wordsOf = (name: string) =>
  name.toUpperCase().replace(/['.]/g, "").replace(/[^A-Z0-9]+/g, " ").trim().split(" ");

/** "The Durst Organization L.P." becomes DURST ORGANIZATION. */
function coreWords(name: string) {
  const words = wordsOf(name.replace(/^the\s+/i, ""));
  return words.slice(0, words.findLastIndex((word) => !LEGAL_FORMS.has(word)) + 1);
}

const isStreetType = (word?: string) => word !== undefined && STREET_TYPES.has(normalizeStreet(word));

/** The words that set a company apart. Street names do not: "80 FLATBUSH", "WATER STREET". */
const distinctiveWords = (words: string[]) =>
  words.filter(
    (word, index) =>
      word.length > 2 &&
      !/\d/.test(word) &&
      !COMMON_WORDS.has(word) &&
      !LEGAL_FORMS.has(word) &&
      !/^\d/.test(words[index - 1] ?? "") &&
      !isStreetType(word) &&
      !isStreetType(words[index + 1]),
  );

/** What to look for in client names, or null when the name says too little. */
export function companyPhrase(name: string, street = "") {
  const words = coreWords(name);
  const streetWords = new Set(wordsOf(street));
  return distinctiveWords(words).some((word) => !streetWords.has(word)) ? words.join(" ") : null;
}

/** One filing can name several companies: "A LLC on behalf of B LLC and C Inc." */
const companiesIn = (client: string) =>
  client.split(/\s+(?:on behalf of|for the benefit of)\s+|;\s*|(?<=\b(?:LLC|Inc|Corp|LP|L\.P)\.?),?\s+(?:and\s+)?/i);

/**
 * Whether a client is this company. The shorter the phrase, the less may follow
 * it: "PHOENIX" is not "Phoenix Houses", and "ONE LOVE" is not "One Love Foundation".
 */
export function namesCompany(client: string, phrase: string) {
  const wanted = phrase.split(" ");
  return companiesIn(client).some((company) => {
    const words = coreWords(company);
    if (!wanted.every((word, index) => words[index] === word)) return false;
    const rest = words.slice(wanted.length);
    if (wanted.length === 1) return rest.length === 0;
    return wanted.length > 2 || rest.every((word) => COMMON_WORDS.has(word));
  });
}

/* ---------- Leaving people out ---------- */

const PROFESSIONAL_FIRM = /\bP\.? ?C\b|\bLaw Offices?\b/i;
const PRIVATE_TRUST = /\btrust\b(?! (?:for|fund))|\bestate of\b/i;
/** Words that show a name belongs to an organization. */
const GROUP_WORD =
  /\b(?:of|for|the|to|bank|services?|cent(?:er|re)|council|union|local|network|networks|new york|nyc?|chamber|health|care|settlement|academy|coalition|alliance|committee|project|board|medical|national|international|strategies|affairs|partners|pbc|l\.?p|n\.?a|houses?|housing|trades|league|engineers|systems|solutions|club|workers|church|schools?|hospitals|justice|residential|infrastructure|charities|consultants|street|avenue)\b/i;

const nameWords = (name: string) => new Set(wordsOf(name).filter((word) => word.length > 1));

/** "Donald E. Graham" is the "Donald Graham" listed as the contact. */
function sharesName(name: string, person: string) {
  const words = nameWords(name);
  return [...nameWords(person)].filter((word) => words.has(word)).length >= 2;
}

/** A client counts as a person unless something shows it is an organization. */
export function isPrivateClient(name: string, contact = "") {
  if (classifyOwner(name) !== "private" || PROFESSIONAL_FIRM.test(name)) return false;
  if (PRIVATE_TRUST.test(name) || sharesName(name, contact)) return true;
  return name.includes(" ") && !GROUP_WORD.test(name);
}

/** A lobbyist is a person when the "firm" is named after one of its own people. */
export function isPrivateLobbyist(name: string, people: string[]) {
  if (classifyOwner(name) !== "private" || PROFESSIONAL_FIRM.test(name)) return false;
  return people.some((person) => sharesName(name, person));
}

const withoutPrincipal = (client: string) =>
  client.replace(/,?\s+(?:on behalf of|for the benefit of|c\/o|attn)\b.*$/i, "").trim();

/* ---------- Offices ---------- */

const OFFICE_WORD =
  /\b(?:Department|Office|Commission|Board|Corporation|Authority|Administration|Fund|System|Advocate|Unit|Service|Task Force|Management)\b/;

/**
 * The public office in an entry such as "Buildings, Department of (DOB)  Jane Doe".
 * The name always follows the abbreviation or a double space. Anything else is dropped.
 */
export function officeName(target: string): string | null {
  const entry = target.trim();
  if (/^NYC Council\b/.test(entry)) return "City Council";
  if (/^Mayor, Office of the\b/.test(entry)) return "Mayor's Office";
  const president = entry.match(/^Borough President - (Manhattan|Bronx|Brooklyn|Queens|Staten Island)\b/);
  if (president) return `${president[1]} Borough President`;
  const board = entry.match(/^Community Boards (Manhattan|Bronx|Brooklyn|Queens|Staten Island) Board No\. (\d+)/);
  if (board) return `${board[1]} Community Board ${board[2]}`;

  const office = `${entry}  `.match(/^([^()]+?)(?:\s*\([A-Z]+\)|\s{2,})/)?.[1];
  if (!office || !OFFICE_WORD.test(office)) return null;
  if (office.startsWith("Law Department")) return "Law Department";
  if (office.startsWith("Comptroller")) return "Office of the Comptroller";
  // "Buildings, Department of" is written back to front.
  const comma = office.lastIndexOf(", ");
  if (comma < 0) return office;
  return `${office.slice(comma + 2).replace(/^The /, "")} ${office.slice(0, comma)}`;
}

/* ---------- Topics ---------- */

const TOPICS: [topic: string, pattern: RegExp][] = [
  ["real estate", /real estate|real property/i],
  ["permits", /\bpermit/i],
  ["zoning", /zoning|ulurp|special permit|variance|map amendment/i],
  ["land use", /land[ -]?use|city planning/i],
  ["landmarks", /landmark|\blpc\b|certificate of appropriateness/i],
  ["affordable housing", /affordable|hpd\b/i],
  ["property tax", /\btax/i],
  ["leases", /\bleas(?:e|ing)/i],
  ["city funding", /budget|funding|\bfunds\b/i],
  ["city contracts", /procurement|contracts?\b/i],
  ["local laws", /legislation|\bintro\b|local law/i],
];
const MOST_TOPICS = 3;

/**
 * What the filings are about, in a few plain words. The texts themselves are
 * never shown: they use planning jargon and sometimes name people.
 */
export function topicsOf(texts: string[]) {
  const withoutType = texts.map((content) => content.replace(/Determination (?:regarding real property|of Board or Commission)/g, ""));
  const count = (pattern: RegExp) => withoutType.filter((content) => pattern.test(content)).length;
  const topics = TOPICS.map(([topic, pattern]) => ({ topic, mentions: count(pattern) }))
    .filter(({ mentions }) => mentions > 0)
    .sort((a, b) => b.mentions - a.mentions)
    .slice(0, MOST_TOPICS)
    .map(({ topic }) => topic);
  if (topics.length > 0) return joinList(topics);
  return texts.some((content) => content.includes("real property")) ? "real estate" : "city decisions";
}

/* ---------- Summing up ---------- */

/** Most frequent first. */
function byFrequency(items: string[]) {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).map(([item]) => item);
}

/** Addresses the filings name, each once, without the one that was searched. */
export function otherSites(texts: string[], address: string) {
  const sites = new Map<string, string>();
  for (const content of texts) {
    // Some filings are written in capitals only.
    for (const site of findAddresses(/[a-z]/.test(content) ? content : titleCase(content))) {
      const key = normalizeStreet(site);
      if (!sites.has(key)) sites.set(key, site);
    }
  }
  sites.delete(normalizeStreet(address.split(",")[0]));
  return [...sites.values()];
}

const cents = (amount: number) => Math.round(amount * 100) / 100;

/** What was paid in each year. The same filing can appear twice, but counts once. */
export function paymentsByYear(filings: Pick<FilingRow, "periodic_id" | "report_year" | "compensation_total">[]) {
  const paid = new Map<number, number>();
  for (const filing of new Map(filings.map((filing) => [filing.periodic_id, filing])).values()) {
    const year = Number(filing.report_year);
    paid.set(year, (paid.get(year) ?? 0) + (Number(filing.compensation_total) || 0));
  }
  return [...paid].map(([year, amount]) => ({ year, paid: cents(amount) })).sort((a, b) => a.year - b.year);
}

type MatchedFiling = FilingRow & { matchedBy: Lobbying["matchedBy"] };

/** One entry per client and firm, the largest payments first. */
export function summarizeFilings(filings: MatchedFiling[], address: string): Lobbying[] {
  const groups = new Map<string, MatchedFiling[]>();
  for (const filing of filings) {
    const client = withoutPrincipal(filing.client_name);
    if (isPrivateClient(client, filing.client_po)) continue;
    const key = [client, filing.lobbyist_name].map((name) => wordsOf(name).join(" ")).join("|");
    groups.set(key, [...(groups.get(key) ?? []), filing]);
  }
  return [...groups.values()].map((group) => summarize(group, address)).sort((a, b) => b.totalPaid - a.totalPaid);
}

function summarize(filings: MatchedFiling[], address: string): Lobbying {
  const [{ client_name, lobbyist_name }] = filings;
  const people = filings.flatMap((row) => [row.lobbyist_po ?? "", ...(row.lobbyist_employees ?? "").split(";")]);
  const independent = isPrivateLobbyist(lobbyist_name, people);
  const years = paymentsByYear(filings);
  const totalPaid = cents(years.reduce((sum, { paid }) => sum + paid, 0));
  const offices = filings.flatMap((row) => (row.lobbyist_targets ?? "").split(";").map(officeName));
  return {
    client: withoutPrincipal(client_name),
    firm: independent ? "an independent lobbyist" : lobbyist_name,
    // A year without payment would stretch "between 2021 and 2023".
    years: totalPaid > 0 ? years.filter(({ paid }) => paid > 0) : years,
    totalPaid,
    about: topicsOf(filings.flatMap(activitiesOf)),
    sites: otherSites(filings.flatMap((row) => [row.client_name, ...activitiesOf(row)]), address),
    officesContacted: byFrequency(offices.filter((office) => office !== null)),
    matchedBy: filings.every((row) => row.matchedBy === "address") ? "address" : "company",
    sourceUrl: sourceOf(filings, independent),
  };
}

/** Exactly the filings that were added up, without the columns that name people. */
function sourceOf(filings: FilingRow[], independent: boolean) {
  const ids = [...new Set(filings.map((row) => row.periodic_id))];
  return tableUrl(datasets.lobbying, {
    select: ["periodic_id", "report_year", "client_name", ...(independent ? [] : ["lobbyist_name"]), "compensation_total"].join(","),
    where: `periodic_id in (${ids.map(text).join(",")})`,
    order: "report_year,periodic_id",
  });
}

/* ---------- Asking the city ---------- */

/** The job types shown as projects. Other filings name scaffolders and plumbers. */
const PROJECT_JOBS = [
  "New Building", "Full Demolition", "Alteration CO", "ALT-CO - New Building with Existing Elements to Remain",
];

/** Companies on the project filings. Many entries are junk such as "PR" or "OWNERS REP". */
async function filingCompanies(lotId: string) {
  const { block, lot } = splitLotId(lotId);
  const sameLot = `bbl is null and upper(borough)=${text(boroughOf(lotId).toUpperCase())} and block=${text(block)} and lot=${text(lot)}`;
  const rows = await fetchRows<{ owner_s_business_name?: string }>(datasets.projects, {
    select: "distinct owner_s_business_name",
    where:
      `job_filing_number like '%-I1' and job_type in (${PROJECT_JOBS.map(text).join(",")}) ` +
      `and (bbl=${text(lotId)} or (${sameLot}))`,
  });
  return rows.map((row) => row.owner_s_business_name ?? "").filter(isCompanyName);
}

async function filingsWhere(where: string) {
  return fetchRows<FilingRow>(datasets.lobbying, { select: FILING_COLUMNS, where });
}

async function filingsByAddress(address: string, borough: string): Promise<MatchedFiling[]> {
  const where = addressFilter(address);
  if (!where) return [];
  const rows = await filingsWhere(where);
  return rows
    .filter((row) => activitiesOf(row).some((content) => namesAddress(content, address, borough)))
    .map((row) => ({ ...row, matchedBy: "address" }));
}

async function filingsByCompany(owner: string, lotId: string, address: string): Promise<MatchedFiling[]> {
  const names = [owner].filter(isCompanyName).concat(await filingCompanies(lotId));
  const street = splitAddress(address)?.street;
  const phrases = [...new Set(names.map((name) => companyPhrase(name, street)))].filter((phrase) => phrase !== null);
  if (phrases.length === 0) return [];
  const rows = await filingsWhere(
    phrases.map((phrase) => `upper(client_name) like ${text(`%${phrase.replaceAll(" ", "%")}%`)}`).join(" or "),
  );
  return rows
    .filter((row) => phrases.some((phrase) => namesCompany(row.client_name, phrase)))
    .map((row) => ({ ...row, matchedBy: "company" }));
}

/** Lobbying that names this address, or the companies behind it. Nothing at all for private owners, and only the address for unknown ones. */
export async function fetchLobbying({ lotId, address }: { lotId: string; address: string }): Promise<Lobbying[]> {
  const borough = boroughOf(lotId);
  const recorded = await recordedOwner(lotId);
  if (recorded === undefined || hasNoOwner(recorded)) return summarizeFilings(await filingsByAddress(address, borough), address);
  const owner = joinBrokenLine(recorded);
  if (classifyOwner(owner) === "private") return [];
  const [byAddress, byCompany] = await Promise.all([
    filingsByAddress(address, borough),
    filingsByCompany(owner, lotId, address),
  ]);
  const seen = new Set(byAddress.map((row) => row.periodic_id));
  return summarizeFilings([...byAddress, ...byCompany.filter((row) => !seen.has(row.periodic_id))], address);
}
