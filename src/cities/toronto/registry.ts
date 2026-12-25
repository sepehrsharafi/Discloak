import { titleCase } from "@/lib/text";
import { fullAddress, STREET_TYPES } from "./streets";

/**
 * Reads the city's lobbyist registry. What leaves this file names companies and
 * public offices only: the registry also lists people, their phone numbers and
 * their addresses.
 */
export type Registration = {
  client: string;
  /** The same as the client when it lobbies for itself. */
  firm: string;
  years: number[];
  topics: string[];
  /** Addresses the registration names: "77 Mutual Street", "2400-2440 Dundas Street West". */
  sites: string[];
  offices: string[];
};

/* ---------- Addresses ---------- */

const TYPES = [...Object.keys(STREET_TYPES).map((short) => titleCase(short)), ...Object.values(STREET_TYPES)].concat(
  "Av", "Cr", "Mall", "Mews", "Quay", "Row", "Walk", "Way", "Line", "Hill", "Path", "Lane",
);
const TYPE = `(?:${TYPES.join("|")})\\b`;
const NUMBER = "\\d{1,5}[A-Za-z]?";
const NAMED_THE = "The (?:Queensway|Kingsway|Esplanade|Donway|West Mall|East Mall)";
const ADDRESS = new RegExp(
  `(?<![\\d.,-])\\b(${NUMBER}(?:\\s*(?:-|–|,|&|/|\\+|\\bto\\b|\\band\\b)+\\s*${NUMBER})*),?\\s+` +
    `((?:${NAMED_THE}|(?:[A-Z][\\w'’.-]*\\s+){1,4}?${TYPE}(?!\\.?\\s+${TYPE}))\\.?(?:\\s+(?:East|West|North|South|[EWNS])\\b(?!['’]))?)`,
  "g",
);
/** House numbers on one site are close together. "April 10, 2018 and 25 King St" is not such a list. */
const FARTHEST_APART = 400;

/** Every address in a text, one by one. "2400-2440 Dundas St W" stays a range. */
export function findSites(text: string) {
  const tidy = text.replace(/\s+/g, " ").replace(/\s*[–-]\s*(?=\d)/g, "-").replace(/(\d) to (?=\d)/g, "$1-");
  const readable = /[A-Z]/.test(tidy.replace(/[^A-Za-z]/g, "").slice(1)) && /[a-z]/.test(tidy) ? tidy : titleCase(tidy);
  const sites = [...readable.matchAll(ADDRESS)].flatMap(([, numbers, street]) => {
    const list = numbers.split(/\s*(?:,|&|\/|\+|\band\b)+\s*/).filter(Boolean);
    const last = parseInt(list.at(-1)!);
    return list
      .filter((number) => Math.abs(parseInt(number) - last) <= FARTHEST_APART)
      .map((number) => fullAddress(`${number} ${street.replace(/\./g, "")}`));
  });
  return [...new Set(sites)];
}

/* ---------- Leaving people out ---------- */

const ORGANIZATION =
  /\b(?:inc|incorporated|ltd|limited|corp|corporation|company|co|llc|lp|llp|partnership|partners|group|holdings?|developments?|developers?|properties|property|realty|homes|investments?|equities|association|society|foundation|church|congregation|synagogue|temple|mosque|university|college|school|academy|hospital|centre|center|council|services|management|architects?|consult(?:ing|ants?)|communications|strateg(?:y|ies)|solutions|international|enterprises|construction|builders?|reit|bank|institute|club|union|alliance|coalition|network|agency|energy|systems|technologies|housing|co-?operative|restaurants?|hotels?|residences?|communities|financial|outdoor|media|storage|transit|condominium|metrolinx|barristers|public affairs|government relations)\b\.?|\bl\.p\./i;

/** Developers whose names would pass for a surname. */
const KNOWN_DEVELOPERS =
  /^(?:almadev|allied|amexon|bentall\s?green\s?oak|cadillac fairview|camrost(?:[- ]felcorp)?|canderel|capreit|carttera|castlepoint\s?numa|cent(?:re|er)court|choice reit|collecdev|concord adex|daniels|devron|diamondcorp|distrikt|dream|fieldgate urban|first urban|fitzrovia|freed|graywood|great gulf|greatwin|greatwise|gwlra|hazelview|hullmark|ivanhoe cambridge|kingsett|lifetime|lindvest|madison|manulife|marlin spring|mattamy|menkes|metropia|minto|osmington|oxford|pemberton|plazacorp|primaris|quadreal|riocan|slate|smartcentres|tricon|tridel|westbank)$/i;

const PRIVATE = /\bestate of\b|\bin trust\b|\b(?:family|living) trust\b|\btrustees?\b|\b(?:mr|mrs|ms|dr)\b\.?/i;

const withoutContact = (name: string) =>
  name
    .replace(/\s*\([^)]*\)?/g, " ")
    .replace(/[,;]?\s+(?:c\/o|attn|attention|on behalf of|care of)\b.*$/i, "")
    .replace(/\s+/g, " ")
    .replace(/[\s,;.-]+$/, "")
    .trim();

const LEGAL_FORM = /\b(?:inc|incorporated|ltd|limited|corp|corporation|llp|l\.l\.p|llc|professional corporation)\b/i;
/** Schools, churches and shelters are often named after someone. */
const INSTITUTION = /\b(?:school|college|university|centre|center|church|hospital|foundation|society|association)\b/i;

/** Other words that only a firm has in its name. */
const FIRM_WORD = /\b(?:advice|architecture|associates|canada|design|intelligence|law|lawyers|living|planning|projects?|public relations|works)\b/i;

/** Firms named after their partners, and others whose names say nothing about being a firm. */
const KNOWN_FIRMS =
  /^(?:aird (?:&|and) berlis|bdp quadrangle|brown dryer gold smuskowitz|conway davis gryski|enterprise canada|fogler, rubinoff|kagan shastri|kutty, syed & mohamed|mccarthy tetrault|miller thomson|papazian heisey myers|sherman brown(?: dryer karol)?)$/i;

const INITIALS = /^[A-Z](?:\.[A-Z])*\.?$/;

/** "Jane Doe Consulting" and "J. Doe & Associates": a given name or initials, and then no business word. */
function startsWithPerson(name: string, givenNames: Set<string>) {
  const words = name.split(/[\s,]+/);
  const next = words.findIndex((word) => !INITIALS.test(word));
  const isBusinessWord = (word: string) => ORGANIZATION.test(word) || FIRM_WORD.test(word);
  if (next > 0) return /^[A-Z][a-z]/.test(words[next]) && !isBusinessWord(words[next]);
  return words.length > 1 && givenNames.has(words[0].toUpperCase()) && !isBusinessWord(words[1]);
}

const nameWords = (name: string) => new Set(name.toUpperCase().match(/[A-ZÀ-Ý]{2,}/g));

function sharesName(name: string, person: string) {
  const words = nameWords(name);
  const shared = [...nameWords(person)].filter((word) => words.has(word)).length;
  return shared >= 2 || (shared === 1 && words.size === 1);
}

/**
 * Whether a name is a person's rather than a company's. People also register
 * under a nickname, a middle name or a colleague, so comparing with the
 * lobbyists is not enough. A legal form makes it a company whatever it is called.
 */
const isPerson = (name: string, people: string[], givenNames: Set<string>) =>
  !LEGAL_FORM.test(name) &&
  !INSTITUTION.test(name) &&
  (people.some((person) => sharesName(name, person)) || startsWithPerson(name, givenNames));

const NOBODY = new Set<string>();

/** The company behind an entry, or null when it could be a private person. */
export function organizationName(name: string, people: string[] = [], givenNames = NOBODY) {
  const tidy = withoutContact(name);
  if (PRIVATE.test(tidy)) return null;
  // "Example Ltd. / Jane Doe", "Example Ltd., Jane Doe" and "Jane Doe - Example Ltd." name a person too.
  const [first] = tidy
    .split(/\s*[/;]\s*|\s+[-–]\s+|,\s+(?!(?:inc|ltd|limited|llc|lp|l\.p|llp|corp)\b)/i)
    .filter((part) => part.length > 4 && ORGANIZATION.test(part) && !isPerson(part, people, givenNames));
  if (first) return first.replace(/\.$/, "");
  return KNOWN_DEVELOPERS.test(tidy) ? tidy : null;
}

const INDEPENDENT = "an independent lobbyist";

/** The lobbying firm, unless it could be a person working alone. */
export function firmName(name: string, people: string[], givenNames = NOBODY) {
  const tidy = withoutContact(name);
  if (KNOWN_FIRMS.test(tidy)) return tidy;
  if (!tidy || /^n\/?a$/i.test(tidy) || isPerson(tidy, people, givenNames)) return INDEPENDENT;
  const isFirm = LEGAL_FORM.test(tidy) || ORGANIZATION.test(tidy) || FIRM_WORD.test(tidy) || !tidy.includes(" ");
  return isFirm ? tidy : INDEPENDENT;
}

/* ---------- Offices and topics ---------- */

const OFFICES: [pattern: RegExp, office: string][] = [
  [/city planning|community planning|urban design|heritage/i, "City Planning"],
  [/development review/i, "Development Review"],
  [/toronto building|building division/i, "Toronto Building"],
  [/transportation/i, "Transportation Services"],
  [/\bttc\b|transit commission/i, "Toronto Transit Commission"],
  [/licen[cs]ing/i, "Municipal Licensing and Standards"],
  [/economic development/i, "Economic Development and Culture"],
  [/city manager/i, "City Manager's Office"],
  [/legal|solicitor/i, "Legal Services"],
  [/engineering/i, "Engineering and Construction Services"],
  [/toronto water/i, "Toronto Water"],
  [/housing secretariat|affordable housing/i, "Housing Secretariat"],
  [/community housing|tchc/i, "Toronto Community Housing"],
  [/shelter/i, "Shelter Services"],
  [/parks/i, "Parks and Recreation"],
  [/create ?to|build toronto/i, "CreateTO"],
  [/real estate/i, "Corporate Real Estate Management"],
  [/parking authority/i, "Toronto Parking Authority"],
  [/waterfront/i, "Waterfront Secretariat"],
  [/fire services/i, "Toronto Fire Services"],
  [/solid waste/i, "Solid Waste Management Services"],
  [/public health/i, "Toronto Public Health"],
];

/** The public office behind a contact. Entries that only name a person are dropped. */
export function officeName(office: string, type: string) {
  if (/mayor/i.test(office) && !/deputy/i.test(office)) return "Mayor's Office";
  if (/member of council/i.test(type)) return "City Council";
  return OFFICES.find(([pattern]) => pattern.test(office))?.[1] ?? null;
}

const TOPICS: [pattern: RegExp, topic: string][] = [
  [/zoning/i, "zoning"],
  [/site plan/i, "site plans"],
  [/official plan/i, "the official plan"],
  [/minor variance/i, "small exceptions to zoning"],
  [/heritage/i, "heritage"],
  [/affordable housing/i, "affordable housing"],
  [/rental housing/i, "rental housing"],
  [/building permits/i, "building permits"],
  [/city-owned/i, "city-owned property"],
  [/signs/i, "signs"],
  [/licen[cs]/i, "licences"],
  [/transportation|transit/i, "transport"],
  [/budget|grants|funding/i, "city funding"],
  [/planning/i, "planning and development"],
];

/** The registry's own subjects, in plain words. The free text is never shown. */
export const topicsOf = (subjects: string) =>
  TOPICS.filter(([pattern]) => pattern.test(subjects)).map(([, topic]) => topic);

/* ---------- Reading the file ---------- */

const ENTITIES: Record<string, string> = { lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" };
const decode = (value: string) =>
  value
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&(lt|gt|quot|apos|amp);/g, (_, name: string) => ENTITIES[name])
    .trim();

const all = (xml: string, tag: string) =>
  [...xml.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "g"))].map(([, content]) => content);
const one = (xml: string, tag: string) => decode(all(xml, tag)[0] ?? "");

const lobbyists = (xml: string) => [
  ...all(xml, "Registrant").map((person) => ({ given: one(person, "FirstName"), family: one(person, "LastName") })),
  ...all(xml, "Communication").map((contact) => ({ given: one(contact, "LobbyistFirstName"), family: one(contact, "LobbyistLastName") })),
];

/** One registration, or null when it names no address or no organization. */
export function readRegistration(xml: string, givenNames = NOBODY): Registration | null {
  // The fields of the registration itself come first, before the people.
  const head = xml.split("<Registrant>")[0];
  const type = one(head, "Type");
  const sites = findSites(one(head, "Particulars"));
  if (sites.length === 0 || type === "Voluntary") return null;

  const contacts = all(xml, "Communication");
  const people = lobbyists(xml).map(({ given, family }) => `${given} ${family}`);
  const named = (list: string, wanted: string) =>
    all(xml, list).filter((entry) => one(entry, "Type") === wanted).map((entry) => one(entry, "Name"))[0] ?? "";
  const firm = named("Firm", type);
  const ownWork = type === "In-house";
  const client = organizationName(ownWork ? firm : named("BENEFICIARY", "Client"), people, givenNames);
  if (!client) return null;

  const days = contacts.map((contact) => one(contact, "CommunicationDate")).filter(Boolean);
  const years = (days.length > 0 ? days : [one(head, "InitialApprovalDate")]).map((day) => Number(day.slice(0, 4)));
  const offices = contacts.map((contact) => officeName(one(contact, "POH_Office"), one(contact, "POH_Type")));
  return {
    client,
    firm: ownWork ? client : firmName(firm, people, givenNames),
    years: [...new Set(years.filter(Boolean))].sort(),
    topics: topicsOf(one(head, "SubjectMatter")),
    sites,
    offices: [...new Set(offices.filter((office) => office !== null))],
  };
}

/** Given names of several lobbyists. Rarer ones are often surnames, or names of streets and places. */
const COMMON = 6;

export function commonGivenNames(files: string[]) {
  const people = new Set(files.flatMap((xml) => lobbyists(xml).map(({ given, family }) => `${given.toUpperCase()}|${family.toUpperCase()}`)));
  const counts = new Map<string, number>();
  for (const person of people) {
    for (const name of person.split("|")[0].match(/[A-ZÀ-Ý]{2,}/g) ?? []) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return new Set([...counts].filter(([, count]) => count >= COMMON).map(([name]) => name));
}

/** A rezoning and what follows take a few years. Lobbying that ended before says nothing about today. */
const YEARS_SHOWN = 5;

export const isRecent = ({ years }: Pick<Registration, "years">, today = new Date()) =>
  (years.at(-1) ?? 0) > today.getUTCFullYear() - YEARS_SHOWN;

export function readRegistry(files: string[]): Registration[] {
  const givenNames = commonGivenNames(files);
  return files
    .flatMap((xml) => all(xml, "SM"))
    .map((entry) => readRegistration(entry, givenNames))
    .filter((entry) => entry !== null)
    .filter((entry) => isRecent(entry));
}
