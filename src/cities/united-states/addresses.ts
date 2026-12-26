import { streetAddress } from "@/lib/address";
import { cities } from "..";

/** The short forms that six cities use for the same types of street. */
const TYPES: Record<string, string> = {
  AL: "ALLEY", ALY: "ALLEY", AV: "AVENUE", AVE: "AVENUE", BL: "BOULEVARD", BLF: "BLUFF", BLVD: "BOULEVARD", BND: "BEND",
  CIR: "CIRCLE", CK: "CREEK", CL: "CANAL", CR: "CIRCLE", CRES: "CRESCENT", CRST: "CREST", CSWY: "CAUSEWAY", CT: "COURT",
  CTR: "CENTER", CV: "COVE", CYN: "CANYON", DR: "DRIVE", EXPY: "EXPRESSWAY", FWY: "FREEWAY", GDNS: "GARDENS", GL: "GLEN", GLN: "GLEN",
  GRN: "GREEN", GRV: "GROVE", GT: "GATE", HL: "HILL", HOLW: "HOLLOW", HTS: "HEIGHTS", HVN: "HAVEN", HW: "HIGHWAY", HWY: "HIGHWAY", HY: "HIGHWAY",
  KNL: "KNOLL", LN: "LANE", LNDG: "LANDING", LP: "LOOP", MALL: "MALL", ML: "MALL", MNR: "MANOR", PASS: "PASS", PATH: "PATH",
  PK: "PARK", PKWY: "PARKWAY", PKY: "PARKWAY", PL: "PLACE", PLZ: "PLAZA", PSGE: "PASSAGE", PT: "POINT", PTE: "POINTE",
  PW: "PARKWAY", PY: "PARKWAY", PZ: "PLAZA", RD: "ROAD", RDG: "RIDGE", ROW: "ROW", RUN: "RUN", RW: "ROW", SPGS: "SPRINGS", SQ: "SQUARE", ST: "STREET",
  STRD: "STREET ROAD", STWY: "STAIRWAY", TE: "TERRACE", TER: "TERRACE", TERR: "TERRACE", TL: "TRAIL", TR: "TRAIL", TRCE: "TRACE", TRL: "TRAIL", VIS: "VISTA", VLG: "VILLAGE", VW: "VIEW",
  WALK: "WALK", WAY: "WAY", WH: "WHARF", WHF: "WHARF", WK: "WALK", WY: "WAY", XING: "CROSSING",
};
const FULL_TYPES = new Set(Object.values(TYPES));
export const isType = (word: string) => word in TYPES || FULL_TYPES.has(word);

const DIRECTIONS: Record<string, string> = { N: "NORTH", S: "SOUTH", E: "EAST", W: "WEST" };
const QUADRANT = /^[NS][EW]$/;
const isDirection = (word: string) => QUADRANT.test(word) || word in DIRECTIONS || Object.values(DIRECTIONS).includes(word);

/** Where the parts of a street name are. "E ST" and "E ST SE" are a street called E, not the east of something. */
function partsOf(words: string[]) {
  const isLetterStreet = isType(words[1] ?? "") && (words.length === 2 || (words.length === 3 && isDirection(words[2])));
  const start = words.length > 1 && isDirection(words[0]) && !isLetterStreet ? 1 : 0;
  const endsInDirection = words.length - start > 2 && isDirection(words.at(-1)!) && isType(words.at(-2)!);
  return { start, last: words.length - (endsInDirection ? 2 : 1) };
}

/** Spells a street out: "W 06TH ST" becomes "WEST 6TH STREET". */
export function fullStreet(recorded: string) {
  const words = recorded.toUpperCase().replace(/\./g, "").trim().split(/\s+/);
  const { start, last } = partsOf(words);
  return words
    .map((word, index) => {
      if (index < start || index > last) return DIRECTIONS[word] ?? word;
      if (index === last && index > start) return TYPES[word] ?? word;
      return word.replace(/^0+(?=\d)/, "");
    })
    .join(" ");
}

/** An address the way people write it: "4830" and "NW 15 AV" become "4830 NW 15th Avenue". */
export const properAddress = (houseNumber: string | number, street: string) =>
  streetAddress(String(houseNumber).trim().replace(/\s*-\s*/g, "-"), fullStreet(street))
    .replace(/^\S+/, (number) => number.toUpperCase())
    .replace(/\bMc([a-z])/g, (_, letter: string) => `Mc${letter.toUpperCase()}`)
    // Quadrants, and the highways of Texas: "IH 35", "SH 71".
    .replace(/\b[NS][ew]\b|\b(?:Ih|Sh|Fm|Rm)(?= \d)/g, (code) => code.toUpperCase());

/** The same for records that keep both in one field. Null without a house number. */
export function addressFromLine(line: string) {
  const [, houseNumber, street] = line.trim().match(/^([1-9]\d*[A-Z]?(?:\s*-\s*\d+[A-Z]?)?)\s+(\S.*)$/i) ?? [];
  return street ? properAddress(houseNumber, street) : null;
}

/* ---------- What people type ---------- */

const ORDINALS = ["FIRST", "SECOND", "THIRD", "FOURTH", "FIFTH", "SIXTH", "SEVENTH", "EIGHTH", "NINTH", "TENTH"];

/** One spelling per word, so "5th", "05TH" and "Fifth" are the same. */
export function plainWord(word: string) {
  const position = ORDINALS.indexOf(word);
  if (position >= 0) return String(position + 1);
  return DIRECTIONS[word] ?? TYPES[word] ?? word.replace(/^0*(\d+)(?:ST|ND|RD|TH)?$/, "$1");
}

const wordsOf = (text: string) => text.toUpperCase().replace(/['’.]/g, "").split(/[^\p{L}\p{N}/-]+/u).filter(Boolean);

/** How people write the states that our cities are in. */
const STATES: Record<string, string> = {
  AZ: "az|arizona", CA: "ca|california", CO: "co|colorado", DC: "d\\.?c\\.?", FL: "fl|florida", IL: "il|illinois", LA: "la|louisiana",
  MA: "ma|massachusetts", MN: "mn|minnesota", NC: "nc|north carolina", NV: "nv|nevada", NY: "ny|new york", OH: "oh|ohio",
  PA: "pa|pennsylvania", TN: "tn|tennessee", TX: "tx|texas", VA: "va|virginia", WA: "wa", WI: "wi|wisconsin",
};
const american = cities.filter(({ state }) => state);
const states = [...new Set(american.map(({ state }) => STATES[state!] ?? state))].join("|");
const CITY = new RegExp(`[\\s,]+(?:${american.map(({ name }) => name).join("|")})(?:[\\s,]+(?:${states}))?(?:[\\s,]+\\d{5}(?:-\\d{4})?)?$`, "i");

/** "100 Main St Boston MA 02135" without the city, but "1200 W Chicago" is on its way to Chicago Avenue. */
export function withoutCity(query: string) {
  const rest = query.replace(CITY, "");
  const [number = "", ...street] = rest.toUpperCase().split(/[\s,]+/).filter(Boolean);
  return /\d/.test(number) && street.some((word) => !isDirection(word)) ? rest : query;
}

export type TypedAddress = {
  houseNumber: number;
  /** Beginnings of the street's name in capitals, without a direction or a type, in every way records spell it. */
  names: string[];
};

/** "5TH" and, for the first ten, "FIFTH". */
export function ordinalsOf(number: number) {
  const suffix = /1[1-3]$/.test(String(number)) ? "TH" : (["TH", "ST", "ND", "RD"][number % 10] ?? "TH");
  return [`${number}${suffix}`, ...(ORDINALS[number - 1] ? [ORDINALS[number - 1]] : [])];
}

/** Null until there is a house number and the start of a street. */
export function readTypedAddress(typed: string): TypedAddress | null {
  const [first, ...street] = wordsOf(typed);
  const houseNumber = Number(first?.match(/^(\d+)[A-Z]?$/)?.[1]);
  if (!houseNumber || street.length === 0) return null;
  // "6th Street" alone is a street, but its number would not pass for a house number anyway.
  const { start } = partsOf(street);
  const words = street.slice(start);
  const last = words.at(-1)!;
  const isTypeSoFar = last.length > 1 && (isType(last) || [...FULL_TYPES].some((type) => type.startsWith(last)));
  if (words.length > 1 && isDirection(last)) words.pop();
  if (words.length > 1 && (isTypeSoFar || isType(words.at(-1)!))) words.pop();

  const number = Number(plainWord(words[0]));
  if (!(number > 0)) return { houseNumber, names: [words.join(" ")] };
  const rest = words.slice(1).map((word) => ` ${word}`).join("");
  const isComplete = /\D/.test(words[0]) || street.length > start + 1;
  const [spelling, ...inWords] = isComplete ? ordinalsOf(number) : [String(number)];
  const names = [spelling, spelling.padStart(isComplete ? 4 : 2, "0"), ...inWords];
  return { houseNumber, names: [...new Set(names.map((name) => name + rest))] };
}

/** Whether an address is on the street that was typed. Its last word may be half-typed. */
export function fitsTyped(typed: string, address: string) {
  // The house numbers were compared before. A building can have several: "103-111".
  const listed = wordsOf(address).slice(1).map(plainWord);
  const words = wordsOf(typed).slice(1);
  return words.every((word, index) => {
    const isLast = index === words.length - 1;
    const position = listed.findIndex((other) => other === plainWord(word) || (isLast && other.startsWith(word)));
    if (position < 0) return false;
    listed.splice(position, 1);
    return true;
  });
}
