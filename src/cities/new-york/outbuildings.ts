import type { ProjectKind } from "../types";

/** What a filing says about the building itself. The description can name people, so it is read and never kept. */
export type FilingText = { kind: ProjectKind; houseNumber: string; floors?: number; floorArea?: number; description?: string };

/** Garages get the number of the house in front of them, with "GAR" behind it. */
const MARKED_AS_GARAGE = /GAR(?:AGE)?$/;
const NAMES_OUTBUILDING = /\bGARAGES?\b|\bGAR\b|\bCAR ?PORT\b|(?<!\bSIDEWALK )\bSHEDS?\b/;
/** "House with garage" is about the house. */
const NAMES_MORE = /(?<!\bSEMI[- ])\bATTACHED (?:\w+ )?GARAGE|\b(?:HOUSE|DWELLING|RESIDENCE|HOME) (?:WITH|AND)\b/;
/** Somebody will live in it: "garage with ADU at 2nd floor". */
const HOLDS_HOME = /\bADU'?S?\b|\b(?:ANCILLARY|ACCESSORY|ADDITIONAL) DWELLING/;
const BECOMES_HOME = /\b(?:INTO|USED AS) (?:AN? )?(?:NEW )?(?:ONE|TWO|SINGLE|1|2)(?: \(\d\))?[- ]FAMILY/;

/** Square feet. A garage of this size is a business, not something behind a house. */
const BIG_GARAGE = 5_000;
const SMALL_BUILDING = 1_200;

/** Whether a filing is only about a private garage or a shed, which nobody would call a building. */
export function isOutbuilding({ kind, houseNumber, floors = 0, floorArea = 0, description = "" }: FilingText) {
  const text = description.toUpperCase();
  if (HOLDS_HOME.test(text) || (kind === "conversion" && BECOMES_HOME.test(text))) return false;
  if (MARKED_AS_GARAGE.test(houseNumber.trim().toUpperCase())) return floorArea < BIG_GARAGE;
  // A conversion can turn a garage into something else, so its text alone proves nothing.
  if (kind === "conversion" || floors > 1 || floorArea >= SMALL_BUILDING) return false;
  return NAMES_OUTBUILDING.test(text) && !NAMES_MORE.test(text);
}

/** Staff try the system out with filings such as "test" at "1 Test Street". */
export const isTrial = (street: string, description = "") =>
  /^TEST STREET$/i.test(street.trim()) || /^(?:test|\d+)$/i.test(description.trim());
