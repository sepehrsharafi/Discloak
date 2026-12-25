import { titleCase } from "@/lib/text";

/** Proper case, plus the Scottish names that Australian streets are full of. */
export const properCase = (text: string) =>
  titleCase(text).replace(/\bMc([a-z])/g, (_, letter: string) => `Mc${letter.toUpperCase()}`);

/** "12a" and "O'DEA AVENUE" become "12A O'Dea Avenue". */
export const formatAddress = (houseNumber: string, street: string) =>
  `${houseNumber.replace(/\s/g, "").toUpperCase()} ${properCase(street)}`;

const STREET_TYPES: Record<string, string> = {
  AV: "AVENUE",
  AVE: "AVENUE",
  BLVD: "BOULEVARD",
  BVD: "BOULEVARD",
  CCT: "CIRCUIT",
  CL: "CLOSE",
  CR: "CRESCENT",
  CRES: "CRESCENT",
  CT: "COURT",
  DR: "DRIVE",
  GR: "GROVE",
  HWY: "HIGHWAY",
  LN: "LANE",
  PDE: "PARADE",
  PL: "PLACE",
  RD: "ROAD",
  SQ: "SQUARE",
  ST: "STREET",
  TCE: "TERRACE",
};
const FULL_STREET_TYPES = new Set(Object.values(STREET_TYPES));

/**
 * Spells out the first street type. "ST" is also short for Saint, so it only
 * counts as Street when no other street type follows: "OLD ST KILDA RD".
 */
function spellOutStreetType(words: string[]) {
  const isType = (word: string) => word in STREET_TYPES || FULL_STREET_TYPES.has(word);
  const other = words.findIndex((word, index) => index > 0 && word !== "ST" && isType(word));
  const at = other > 0 ? other : words.findIndex((word, index) => index > 0 && word === "ST");
  const full = STREET_TYPES[words[at]];
  // The last word may still be growing: "ST" can become "STANLEY".
  const unfinished = at === words.length - 1 && full?.startsWith(words[at]);
  return full && !unfinished ? words.with(at, full) : words;
}

export type TypedAddress = { houseNumber: string; street: string };

/**
 * What someone has typed so far, spelled the way the official address lists do.
 * Null without a house number and the start of a street, because those lists
 * can only be searched quickly from the front.
 */
export function readTypedAddress(query: string): TypedAddress | null {
  const words = query
    .toUpperCase()
    .replace(/[^A-Z0-9'/\- ]+/g, " ")
    // "5/12 Smith Street" is flat 5 at number 12.
    .replace(/^\s*\w+\s*\/\s*(?=\d)/, "")
    // The state and postcode are not part of every list.
    .replace(/\s+(NSW|VIC)?(\s+\d{4})?\s*$/, "")
    .trim()
    .split(/\s+/);
  const [houseNumber, ...street] = words;
  if (!/^\d+[A-Z]?(-\d+[A-Z]?)?$/.test(houseNumber) || street.length === 0) return null;
  return { houseNumber, street: spellOutStreetType(street).join(" ") };
}

const OTHER_STREET_TYPES = ["WAY", "LOOP", "RISE", "PARKWAY", "ESPLANADE", "WALK", "MEWS", "BOULEVARDE"];
const ANY_STREET_TYPE = [...FULL_STREET_TYPES, ...Object.keys(STREET_TYPES), ...OTHER_STREET_TYPES].join("|");
const WHOLE_ADDRESS = new RegExp(
  // "141 Rooty Hill Road South, Eastern Creek": a direction only belongs to the street before a comma.
  String.raw`^(\d+[A-Z]?(?: ?- ?\d+[A-Z]?)?) ([A-Z' ]+? (?:${ANY_STREET_TYPE})(?: (?:NORTH|SOUTH|EAST|WEST)(?=,))?),? ([A-Z' -]+?)(?:,? NSW|,? VIC)?(?:,? \d{4})?$`,
);

/** Takes "1 Tablelands St, Box Hill NSW 2765" apart. Null for anything less tidy. */
export function splitAddress(line: string) {
  const [, houseNumber, street, suburb] = line.toUpperCase().trim().replace(/\s+/g, " ").match(WHOLE_ADDRESS) ?? [];
  if (!houseNumber) return null;
  return {
    houseNumber: houseNumber.replaceAll(" ", ""),
    street: street.replace(/\w+$/, (type) => STREET_TYPES[type] ?? type),
    suburb,
  };
}
