const SHORT_FORMS: Record<string, string> = {
  STREET: "ST", STR: "ST", AVENUE: "AVE", AV: "AVE", ROAD: "RD", PLACE: "PL",
  BOULEVARD: "BLVD", DRIVE: "DR", LANE: "LN", COURT: "CT", PARKWAY: "PKWY",
  TERRACE: "TER", SQUARE: "SQ", HIGHWAY: "HWY", TURNPIKE: "TPKE",
  WEST: "W", EAST: "E", NORTH: "N", SOUTH: "S", SAINT: "ST",
  FIRST: "1", SECOND: "2", THIRD: "3", FOURTH: "4", FIFTH: "5", SIXTH: "6",
  SEVENTH: "7", EIGHTH: "8", NINTH: "9", TENTH: "10", ELEVENTH: "11", TWELFTH: "12",
};

/**
 * One spelling per street, so "WEST 31ST STREET", "W. 31ST ST" and
 * "West 31 Street" all compare equal.
 */
export function normalizeStreet(text: string) {
  return text
    .toUpperCase()
    .replace(/['.]/g, "")
    .replace(/[^A-Z0-9-]+/g, " ")
    .trim()
    .split(" ")
    .map((word) => word.replace(/^(\d+)(ST|ND|RD|TH)$/, "$1"))
    .map((word) => SHORT_FORMS[word] ?? word)
    .join(" ");
}

const SUITE = /[,#]|\b(SUITE|STE|FLOOR|FLR|FL|ROOM|RM|UNIT|APT)\b/i;

/** An office street without the suite, or a house number repeated in front. */
export function normalizeOfficeStreet(street: string, houseNumber: string) {
  const withoutSuite = street.split(SUITE)[0];
  const normalized = normalizeStreet(withoutSuite);
  const repeated = `${houseNumber.toUpperCase()} `;
  return normalized.startsWith(repeated) ? normalized.slice(repeated.length) : normalized;
}

const STREET_TYPES =
  "Street|St|Avenue|Ave|Road|Rd|Place|Pl|Boulevard|Blvd|Drive|Dr|Lane|Court|Parkway|Pkwy|Terrace|Square|Plaza|Broadway";
const ADDRESS = new RegExp(
  `\\b\\d{1,5}(?:-\\d{1,5})?\\s+(?:(?:[NSEW]\\.?|[A-Z][\\w'.]*|\\d+(?:st|nd|rd|th)?)\\s+){0,3}?(?:${STREET_TYPES})\\b`,
  "g",
);

/** Every street address written in a piece of text. */
export function findAddresses(text: string) {
  return text.match(ADDRESS) ?? [];
}
