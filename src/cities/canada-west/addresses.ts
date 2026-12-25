import { titleCase } from "@/lib/text";

/** Records write "17 AV SW" or "Burrard St". People read "17 Avenue SW" and "Burrard Street". */
const STREET_TYPES: Record<string, string> = {
  AL: "Alley", AV: "Avenue", BA: "Bay", BV: "Boulevard", CA: "Cape", CE: "Centre", CI: "Circle", CL: "Close",
  CM: "Common", CO: "Court", CR: "Crescent", CV: "Cove", DR: "Drive", GA: "Gate", GD: "Gardens", GR: "Green",
  GV: "Grove", HE: "Heath", HI: "Highway", HL: "Hill", HT: "Heights", IS: "Island", LD: "Landing", LI: "Link",
  LN: "Lane", ME: "Mews", MR: "Manor", MT: "Mount", PA: "Park", PH: "Path", PL: "Place", PR: "Parade",
  PS: "Passage", PT: "Point", PY: "Parkway", PZ: "Plaza", RD: "Road", RI: "Rise", RO: "Row", SQ: "Square",
  ST: "Street", TC: "Terrace", TR: "Trail", VI: "Villas", VW: "View", WK: "Walk", WY: "Way",
  AVE: "Avenue", BLVD: "Boulevard", CIR: "Circle", CRES: "Crescent", CRT: "Court", CT: "Court", GDNS: "Gardens",
  HTS: "Heights", HWY: "Highway", PKWY: "Parkway", TERR: "Terrace",
};

/** What may follow the street type: a quadrant, or a side as in "East Kent Avenue North". */
const DIRECTION = /^(?:NW|NE|SW|SE|NORTH|SOUTH)$/i;

const typePosition = (words: string[]) => words.length - (DIRECTION.test(words.at(-1) ?? "") ? 2 : 1);

/** Title case, plus the names it gets wrong: "McKenzie", "Na'a", "10A" and quadrants such as "NW". */
export const properCase = (name: string) =>
  titleCase(name)
    .replace(/\bMc([a-z])/g, (_, letter: string) => `Mc${letter.toUpperCase()}`)
    .replace(/'[A-Z]\b/g, (ending) => ending.toLowerCase())
    .replace(/\b\d+[a-z]\b|\b(?:Nw|Ne|Sw|Se|Cpr|Lrt)\b/g, (code) => code.toUpperCase());

/** "1212 17 AV SW" becomes "1212 17 Avenue SW". Expects a house number in front. */
export function properAddress(address: string) {
  const words = address.trim().split(/\s+/);
  const position = typePosition(words);
  const type = STREET_TYPES[words[position]?.toUpperCase()];
  // Without a name between the number and the type, it is no type: "100 PARK".
  if (type && position >= 2) words[position] = type;
  return properCase(words.join(" "));
}

/** The code Calgary uses: "Avenue" is "AV". */
export const streetTypeCode = (fullName: string) =>
  Object.keys(STREET_TYPES).find((code) => code.length === 2 && STREET_TYPES[code] === fullName) ?? fullName;

/** "AVE", "AV" and a half-typed "AVEN" all mean "Avenue". */
function streetTypeFrom(word: string) {
  if (STREET_TYPES[word]) return STREET_TYPES[word];
  if (word.length < 3) return undefined;
  return Object.values(STREET_TYPES).find((fullName) => fullName.toUpperCase().startsWith(word));
}

/** The type of street in an address that starts with a number: "Way" in "100 Crowfoot Way NW". */
function streetTypeIn(address: string) {
  const words = address.toUpperCase().replace(/\./g, "").split(/[ ,]+/);
  const position = typePosition(words);
  return position >= 2 ? streetTypeFrom(words[position]) : undefined;
}

/** Crowfoot Way is not the Crowfoot Crescent someone asked for. An address without a type can be either. */
export function hasTypedStreetType(typed: string, address: string) {
  const [wanted, listed] = [streetTypeIn(typed), streetTypeIn(address)];
  return !wanted || !listed || wanted === listed;
}

export type TypedAddress = {
  /** In capitals, as in the records: "1212", "2934B". */
  houseNumber?: string;
  /** Beginnings of the street name in the ways the records may spell it. */
  streets: string[];
};

/** What someone means by "10125 - 108th ave". Each city spells street types its own way. */
export function readTypedAddress(query: string, spellType: (fullName: string) => string): TypedAddress {
  const words = query
    .split(",")[0]
    .toUpperCase()
    .replace(/[^\p{L}\p{N}' ]/gu, " ")
    .replace(/\b(\d+)(?:ST|ND|RD|TH)\b/g, "$1")
    .replace(/\b(N|S|NORTH|SOUTH) ?(W|E|WEST|EAST)\b/g, (_, side: string, half: string) => side[0] + half[0])
    .split(" ")
    .filter(Boolean);

  // "17 AVENUE SW" is a street of its own, not house number 17.
  const isNumberedStreet = typePosition(words) === 1 && /^(?:Avenue|Street)$/.test(streetTypeFrom(words[1]) ?? "");
  const hasHouseNumber = /^\d+[A-Z]?$/.test(words[0] ?? "") && words.length > 1 && !isNumberedStreet;
  const street = hasHouseNumber ? words.slice(1) : words;
  const position = typePosition(street);
  const type = position > 0 ? streetTypeFrom(street[position]) : undefined;
  const streets = type ? [street, street.with(position, spellType(type).toUpperCase())] : [street];
  return {
    houseNumber: hasHouseNumber ? words[0] : undefined,
    streets: [...new Set(streets.map((spelling) => spelling.join(" ")))].filter(Boolean),
  };
}
