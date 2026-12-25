import { streetAddress } from "@/lib/address";

/** What records add for a building behind or in front of another: "215 GAR", "31-42REAR", "966 REAR B". */
const ANNEX = /[\s-]*(?:GAR(?:AGE)?|REAR?|FRONT)(?:[\s-]+[A-Z])?$/;

/** "115-72AGAR" becomes "115-72A", "109- 74" becomes "109-74". */
export const plainHouseNumber = (recorded = "") =>
  recorded.trim().toUpperCase().replace(ANNEX, "").replace(/\s*-\s*/g, "-").replace(/(\d) ([A-Z])$/, "$1$2");

const DIRECTIONS: Record<string, string> = { N: "NORTH", S: "SOUTH", E: "EAST", W: "WEST" };
const TYPES: Record<string, string> = {
  ST: "STREET", AVE: "AVENUE", AV: "AVENUE", RD: "ROAD", PL: "PLACE", BLVD: "BOULEVARD", DR: "DRIVE", LN: "LANE",
  CT: "COURT", PKWY: "PARKWAY", TER: "TERRACE", SQ: "SQUARE", PLZ: "PLAZA", HWY: "HIGHWAY", EXPY: "EXPRESSWAY",
  EXPWY: "EXPRESSWAY", TPKE: "TURNPIKE", CIR: "CIRCLE", CRES: "CRESCENT", CTR: "CENTER", CONC: "CONCOURSE",
  ALY: "ALLEY", EXT: "EXTENSION", GDNS: "GARDENS", HTS: "HEIGHTS", TRL: "TRAIL", GRN: "GREEN", ESPL: "ESPLANADE",
};
const NAMES: Record<string, string> = { NY: "NEW YORK", "B'WAY": "BROADWAY", BWAY: "BROADWAY", LEX: "LEXINGTON" };

/** Spells a street out: "W  31 ST" becomes "WEST 31 STREET", "EAST NY AVE" becomes "EAST NEW YORK AVENUE". */
export function fullStreet(recorded: string) {
  const words = recorded.trim().toUpperCase().split(/\s+/);
  const last = words.length - 1;
  // "PARK AVE S" ends in a direction, "AVE S" in a letter.
  const endsInDirection = last > 1 && words[last] in DIRECTIONS;
  return words
    .map((word, index) => {
      const next = words[index + 1];
      if (index === 0 && last > 0) {
        if (word === "B" && /^\d/.test(next)) return "BEACH";
        return DIRECTIONS[word] ?? (word === "AVE" ? "AVENUE" : (NAMES[word] ?? word));
      }
      if (index === last && endsInDirection) return DIRECTIONS[word];
      // "ST" inside a name is a saint: "EAST ST MARKS PL".
      const isSaint = word === "ST" && index < last && !(endsInDirection && index === last - 1) && !/^\d/.test(words[index - 1]);
      return isSaint ? word : (TYPES[word] ?? NAMES[word] ?? word);
    })
    .join(" ");
}

/** An address the way people write it: "320F" and "B 101 ST" become "320F Beach 101st Street". */
export const buildingAddress = (houseNumber: string | undefined, street: string) =>
  streetAddress(plainHouseNumber(houseNumber), fullStreet(street))
    .replace(/^\d[\d-]*[a-z]\b/, (number) => number.toUpperCase())
    .replace(/\bMc([a-z])/g, (_, letter: string) => `Mc${letter.toUpperCase()}`);

const STREET_TYPE = new Set(Object.values(TYPES));

/** Splits "104-07 GAR 216 STREET" into number and street. "12 AVENUE" is a street only. */
export function splitLine(line: string) {
  const [, houseNumber, street] = line.trim().match(/^(\d[\dA-Z-]*)\s+(?:(?:GAR|GARAGE|REAR?)\s+)?(\S.*)$/i) ?? [];
  return street && !STREET_TYPE.has(fullStreet(`X ${street}`).slice(2)) ? { houseNumber, street } : { street: line.trim() };
}

export function addressOfLine(line: string) {
  const { houseNumber, street } = splitLine(line);
  // Without a number it may be the name of a building, and "W HOTEL" is not in the west.
  return houseNumber ? buildingAddress(houseNumber, street) : streetAddress(undefined, street);
}
