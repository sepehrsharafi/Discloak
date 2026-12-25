import type { Owner } from "../types";
import { titleCase } from "@/lib/text";
import { datasets, fetchRows } from "./socrata";

const anyOf = (...patterns: string[]) => new RegExp(`\\b(?:${patterns.join("|")})\\b`);

/** Business words that end a company's name: "ALLOY DEVELOPMENT", "1747 ASSOCIATES". */
const BUSINESS_WORD =
  "REALTY|REALTIES|RLTY|REAL ESTATE|ASSOCIATES|ASSOCS?|ASSN|CONDOMINI?UMS?|CONDOS?|PROPERTY|PROPERTIES|OWNERS|" +
  "HOLDINGS?|HOUSING|HSG|DEVELOPMENTS?|DEVELOPERS|FUND|MANAGEMENT|MGMT|PARTNERS|PARTNERSHIP|ENTERPRISES?|EQUITIES|" +
  "COOPERATIVE|HOMEOWNERS|INVESTMENTS?|INVESTORS|VENTURES?|TENANTS|APARTMENTS|APTS|COMPANY|COMPANIES|CONSTRUCTION|" +
  "BUILDERS|INDUSTRIES|ORGANIZATION|GROUP";
/** What may follow the last business word: a cut-off "CORP", a number, a numeral. */
const NAME_TAIL = "CO|COR|CP|LP|L P|LC|LL|I|II|III|IV|V|VI|ETC|NY|NYC|USA|\\d+";
const BUSINESS_NAME = new RegExp(`\\S (?:${BUSINESS_WORD})(?: (?:${NAME_TAIL}))*$`);

/** Endings only a registered company may use. */
const LEGAL_FORM = anyOf(
  "L\\.? ?L\\.? ?[CP]", "PLLC", "INC", "INCORPORATED", "LTD", "LIMITED", "HDFC",
  // The records cut long names short: "CORPORATIO", "CORPORA".
  "CORP(?:O(?:R(?:A(?:T(?:I(?:ON?)?)?)?)?)?)?",
  // They also lose spaces: "BEDFORD PARK REALTYCORP".
  `(?:${BUSINESS_WORD}|STREET|AVENUE|AVE)(?:LLC|INC|CORP)`,
);

const INSTITUTION = anyOf(
  "CONGREGATION", "SYNAGOGUE", "YESHIVA", "MASJID", "(?:ARCH)?DIOCESE", "MINISTRIES", "UNIVERSITY", "HOSPITALS?",
  "MUSEUM", "SEMINARY", "CEMETERY", "FOUNDATION", "ASSOCIATION", "SOCIETY", "INSTITUTE", "FEDERAL CREDIT UNION",
  "BOARD OF (?:MANAGERS|TRUSTEES|DIRECTORS)", "HOUSING DEVELOPMENT FUND", "CONDOMINI?UM", "SALVATION ARMY", "CON EDISON",
  "(?:SAVINGS|NATIONAL|FEDERAL|CHASE|MANHATTAN|MUTUAL) BANK", "BANK (?:OF|NA|USA|FOR|TRUST|NATIONAL|FSB)", "M&T BANK",
  "TRUST COMPANY", "SAVINGS FUND", "COMMUNITY LAND TRUST", "(?:BRONX|QUEENS|MANHATTAN) LAND TRUST",
  "SCHOOL (?:OF|FOR)", "COLLEGE OF", "(?:SCHOOL|COLLEGE)$",
  "(?:MEDICAL|JEWISH|ISLAMIC|COMMUNITY|CULTURAL|HEALTH|CARE) CENTER", "(?:YACHT|SOCIAL|TENNIS|BOYS) CLUB", "LITTLE LEAGUE",
  "TEMPLE (?:BETH|OF|EMANU|ISRAEL)", "CHURCH(?:ES)? OF", "IGLESIA (?:DE|DEL|BAUTISTA|CRISTIANA|PENTECOSTAL|EVANGELICA)",
);
/** "CHURCH" and "TEMPLE" are surnames too, so they need a word that says which church. */
const HOUSE_OF_WORSHIP = anyOf("CHURCH", "CHURC?", "CH", "TEMPLE", "TABERNACLE", "CATHEDRAL", "PARISH", "MISSION");
const DENOMINATION = anyOf(
  "BAPTIST", "METHODIST", "CATHOLIC", "R ?C", "LUTHERAN", "PRESBYTERIAN", "EPISCOPAL", "PENTECOSTAL", "ORTHODOX",
  "EVANGELICAL", "REFORMED", "ADVENTIST", "APOSTOLIC", "CONGREGATIONAL", "MORAVIAN", "HOLINESS", "GOSPEL", "OF GOD",
);

const PUBLIC_BODY = anyOf(
  "(?:DEPARTMENT|DEPT) (?:OF|FOR)", "(?:POLICE|PARKS) DEP(?:ARTMEN)?T", "^FIRE DEPARTMENT",
  "(?:HOUSING|TRANSIT|TRANSPORTATION|PORT|POWER|DORMITORY|CONSTRUCTION|PARK CITY) AUTH(?:ORITY)?",
  "^(?:THE )?(?:PEOPLE OF )?(?:THE )?(?:CITY|STATE) OF (?:NEW YORK|NY)", "^(?:THE )?UNITED STATES", "US GOVERNMENT",
  "^(?:NYC|NYS|NEW YORK (?:CITY|STATE)) (?:ADMINISTRATION|COMPTROLLER|DEP\\w*|DIV\\w*|DORM|OFF\\w*|PARKS?|MENTAL)",
  "^(?:NYC|NYS|NEW YORK STATE)$", "^MTA", "^USPS", "^AMTRAK", "HOUSING PRESERVATION AND DEVELOPMENT",
  "NYC HOUSING DEVELOPMENT CORP", "(?:NYC|NEW YORK CITY) ECONOMIC DEVELOPMENT CORP\\w*", "HEALTH (?:AND|&) HOSPITALS",
  "HUMAN RESOURCES ADMINISTRATION", "URBAN DEVELOPMENT CORPORATION", "INDUSTRIAL DEVELOPMENT AGENCY",
  "(?:EDUCATIONAL|UNIVERSITY) CONSTRUCTION FUND", "(?:CITY|STATE) UNIVERSITY OF NEW YORK", "PUBLIC LIBRARY",
  "NATIONAL PARK SERVICE", "SECRETARY OF (?:HOUSING|URBAN|VETERANS)", "BUREAU OF",
  "(?:REPUBLIC|KINGDOM|GOVERNMENT) OF", "CONSULATE GENERAL", "PERMANENT MISSION",
);

/** Words that only people's estates, trusts and shared titles use. */
const PERSONAL = anyOf(
  "IRREV\\w*", "REVOC\\w*", "LIVING TR\\w*", "FAMILY (?:\\d+ )?(?:LAND )?TR\\w*", "(?<!REAL )ESTATE OF", "LIFE ESTATE",
  "TESTAMENTARY", "EXECUT(?:OR|RIX|ORS)", "HEIRS?", "WILL OF", "U/?A/?D", "DTD", "DATED",
  "JOINT TENANTS?", "AS TENANTS", "TENANTS? IN COMMON",
);

const PLACEHOLDER = anyOf(
  "UNAVAILABLE", "UNKNOWN", "NOT ON FILE", "NOT APPLICABLE", "NO NAME", "NO OWNER", "VARIOUS",
  "OWNER'?S? ?(?:/|REP|AGENT)\\w*",
);

/** What the records say where no owner is known. The whole entry has to match, "NO NAME GIVEN, JANE" is a person. */
const NO_OWNER =
  /^(?:(?:NAME |OWNER )?(?:UNAVAILABLE|UNKNOWN|NOT ON FILE|NOT AVAILABLE)(?: OWNER)?|NOT APPLICABLE|N\/?A|NO OWNER|OWNER(?:\/AGENT)?|OWNER NAME UNAVAILABLE)?$/;

/** Whether the city simply has no owner on record, which is something else than a private one. */
export const hasNoOwner = (recorded: string) => NO_OWNER.test(recorded.trim().toUpperCase());

/** Everything after these words names a contact, an agent or a share, not the owner. */
const CARE_OF =
  /\s*(?:C ?\/ ?O\b|%|\bATTN\b|\bAS (?:\w+ )?(?:TRUSTEES?|NOMINEE|AGENT|MEMBER|TO)\b|\bCUSTODIAN\b|\bF\/?B\/?O\b|\bNOT IN ITS\b|\bD\/?B\/?A\b).*$/;

/** A remark behind a name: "ROCKEFELLER CENTER PROPERTIES (RCP)". */
const REMARK = /\s*\([^()]*\)?$/;

/** What may still belong to a name after its legal form: "LIMITED LIABILITY COMPANY". */
const REST_OF_FORM = /^(?:[., ]*\b(?:LIABILITY|PARTNERSHIP|COMPANY|CO|LLC|L\.L\.C|INC|CORP|LTD|LP|L\.P|HDFC)\b)*\.?/;

/** "L.P." may be somebody's initials, so it only counts after two words. */
const LIMITED_PARTNERSHIP = /^\S+ .*?[., ]L\.?P\b\.?/;

/** "80-88 FLATBUSH, L.L.C." and "80-88 FLATBUSH LLC" read the same. */
const plain = (name: string) =>
  name.replace(/\b([A-Z])\.(?=[A-Z]\b)/g, "$1").replace(/[.,]+/g, " ").replace(/\s+/g, " ").trim();

/** The owner alone, in capitals: no contact person, no agent, no share. */
function ownerPart(name: string) {
  const line = name.toUpperCase().replace(/\s+/g, " ").trim().replace(CARE_OF, "");
  const form = [...line.matchAll(new RegExp(LEGAL_FORM, "g"))].find((match) => match.index > 0);
  if (!form) {
    const name = (line.match(LIMITED_PARTNERSHIP)?.[0] ?? line.split(",")[0]).trim();
    const withoutRemark = name.replace(REMARK, "");
    return BUSINESS_NAME.test(plain(withoutRemark)) || PUBLIC_BODY.test(withoutRemark) ? withoutRemark : name;
  }
  // Stop at the legal form. People are sometimes written behind it: "FIRST AVE LLC/JANE DOE".
  const end = form.index + form[0].length;
  return line.slice(0, end) + (line.slice(end).match(REST_OF_FORM)?.[0] ?? "");
}

/**
 * Whether an owner may be named. Only clear companies and public bodies are;
 * every doubt ends as "private".
 */
export function classifyOwner(name: string): Owner["kind"] {
  const whole = plain(name.toUpperCase());
  const owner = plain(ownerPart(name));
  if (!/[A-Z]/.test(owner) || PLACEHOLDER.test(whole) || PERSONAL.test(whole)) return "private";
  if (PUBLIC_BODY.test(owner) && !/\b(?:LLC|INC|LTD)\b/.test(owner)) return "public_body";
  // From here on, a single word may just as well be a surname.
  if (!owner.includes(" ")) return "private";
  if (LEGAL_FORM.test(owner) || LIMITED_PARTNERSHIP.test(owner) || INSTITUTION.test(owner)) return "company";
  if (/\bTRUST(?:EES?)?\b/.test(owner)) return "private";
  if (BUSINESS_NAME.test(owner)) return "company";
  return HOUSE_OF_WORSHIP.test(owner) && DENOMINATION.test(owner) ? "company" : "private";
}

export const isCompanyName = (name: string) => classifyOwner(name) === "company";

/** A name as shown to people, for owners that are not private. */
export const displayName = (name: string) =>
  titleCase(ownerPart(name).replace(/,(?=\S)/g, ", "))
    // Letters without a vowel are initials: "DS Fordham Landing", "JM Realty".
    .replace(/\b(?!(?:St|Mt|Dr|Jr|Sr|Mr|Rd|Nd|Th|Ft|Ltd)\b)[B-DF-HJ-NP-TV-XZ][b-df-hj-np-tv-xz]{1,2}\b/g, (letters) =>
      letters.toUpperCase(),
    );

/** Whether a record names the owner only, and no contact person behind it. */
export const namesOwnerOnly = (name: string) => plain(ownerPart(name)) === plain(name.toUpperCase());

/** The records break a long name with a stray space after 40 characters. */
export const joinBrokenLine = (name: string) =>
  name.length > 41 && name[40] === " " ? name.slice(0, 40) + name.slice(41) : name;

/** The owner exactly as recorded. It may name a person, so it must stay on the server. */
export async function recordedOwner(lotId: string) {
  const [lot] = await fetchRows<{ ownername?: string }>(datasets.lots, {
    select: "ownername",
    where: `bbl=${lotId}`,
    limit: 1,
  });
  return lot && (lot.ownername ?? "");
}

export async function fetchOwner(lotId: string): Promise<Owner | null> {
  const recorded = await recordedOwner(lotId);
  if (recorded === undefined || hasNoOwner(recorded)) return null;
  const name = joinBrokenLine(recorded);
  const kind = classifyOwner(name);
  if (kind === "private") return { kind, lotId };
  return { kind, lotId, name: displayName(name), sourceUrl: `https://zola.planning.nyc.gov/bbl/${lotId}` };
}
