import type { ProjectKind, Stage } from "../types";
import { type Query, fetchRecords } from "../canada-east/ckan";
import { readFloors } from "./descriptions";

/** Building permits that are not closed yet, one row per permit and revision. */
export const PERMITS = "6d0229af-bc54-46de-9c2b-26759b01dd05";

const AREAS = [
  "ASSEMBLY", "INSTITUTIONAL", "RESIDENTIAL", "BUSINESS_AND_PERSONAL_SERVICES", "MERCANTILE", "INDUSTRIAL",
] as const;

const FIELDS = [
  "PERMIT_NUM", "PERMIT_TYPE", "STRUCTURE_TYPE", "WORK", "STREET_NUM", "STREET_NAME", "STREET_TYPE",
  "STREET_DIRECTION", "GEO_ID", "WARD_GRID", "APPLICATION_DATE", "ISSUED_DATE", "STATUS", "DESCRIPTION",
  "CURRENT_USE", "PROPOSED_USE", "DWELLING_UNITS_CREATED", ...AREAS,
] as const;

export type PermitRow = Record<Exclude<(typeof FIELDS)[number], (typeof AREAS)[number]>, string | null> &
  Record<(typeof AREAS)[number], number | null>;

const NEW_BUILDINGS = [
  "New Building", "New Building - Lead", "New Building - By Renovation", "New Building-Certified",
  "New Building Certified - Lead", "New Laneway / Rear Yard Suite",
];
const ALTERATIONS = ["Addition(s) ", "Addition", "Multiple Projects", "Interior Alterations", "Change of Use"];
/** Permission to start with part of a building while the rest is still being checked. */
const EARLY_STARTS = ["Partial Permit - Foundation", "Partial Permit - Structural Framing"];

const ROWS_WANTED: Query["filters"] = {
  // Later revisions repeat the same project, or belong to one that has long been finished.
  REVISION_NUM: ["00"],
  WORK: [...NEW_BUILDINGS, ...ALTERATIONS, ...EARLY_STARTS, "Demolition"],
};

export const fetchPermits = () => fetchRecords<PermitRow>("toronto", PERMITS, { fields: FIELDS, filters: ROWS_WANTED });

/* ---------- Stages ---------- */

const ENDED = /abandon|withdrawn|revo(?:ked|cation)|cancel|refus|not accepted|closed/i;
const PERMIT_OUT = /^(?:inspection|permit issued|revision issued)/i;

export function stageOfPermit({ STATUS, ISSUED_DATE }: Pick<PermitRow, "STATUS" | "ISSUED_DATE">): Stage | null {
  const status = STATUS?.trim() ?? "";
  if (ENDED.test(status)) return null;
  if (/on hold|suspended/i.test(status)) return "on_hold";
  return ISSUED_DATE || PERMIT_OUT.test(status) ? "approved_to_build" : "proposed";
}

/* ---------- Kinds ---------- */

const SMALL_STRUCTURES =
  /garage|carport|porch|tent\b|temporary|portable|storage room|air supported|tower$|swimming pool|amusement|^other$/i;
/** Site offices, noise walls and the like stand only while something else is built. */
const NOT_A_BUILDING =
  /temporary|trailer|portable|noise|mock-?up|\btents?\b|\bsheds?\b|containers?\b|gantry|egress|emergency|tunnel|sub ?station|bunker|washroom|accessory (?:building|structure)|bike shelter|prefabricated structure/i;
const BIG_ADDITION = 1000;
const MANY_HOMES = 3;
const CREATES_HOMES = /conver|covert|creat|addition|\bnew\b|legali[sz]e/i;

export const homesOf = (row: Pick<PermitRow, "DWELLING_UNITS_CREATED">) => Number(row.DWELLING_UNITS_CREATED) || 0;

const areaOf = (row: PermitRow) => AREAS.reduce((sum, use) => sum + (Number(row[use]) || 0), 0);

function isNewBuilding(row: PermitRow) {
  const about = row.DESCRIPTION ?? "";
  // A garage turned into a home is not a new building.
  if (/laneway/i.test(row.WORK ?? "")) return !/conver|addition|alter|renovat/i.test(about);
  if (homesOf(row) === 0 && /\baddition\b/i.test(about) && !/\bnew\b/i.test(about)) return false;
  if (homesOf(row) > 0 || (readFloors(about) ?? 0) > 2) return !/garage$/i.test(row.STRUCTURE_TYPE?.trim() ?? "");
  return !SMALL_STRUCTURES.test(row.STRUCTURE_TYPE?.trim() ?? "") && !NOT_A_BUILDING.test(about);
}

function isMajorConversion(row: PermitRow) {
  if (/^Addition/.test(row.WORK ?? "") && areaOf(row) >= BIG_ADDITION) return true;
  const changesUse = row.CURRENT_USE?.trim().toLowerCase() !== row.PROPOSED_USE?.trim().toLowerCase();
  return homesOf(row) >= MANY_HOMES && (changesUse || CREATES_HOMES.test(row.DESCRIPTION ?? ""));
}

/** A house, not just the garage or part of the building. */
function isWholeDemolition(row: PermitRow) {
  const about = row.DESCRIPTION ?? "";
  if (/\bpartial(?:ly)?\b|\bportion\b|\bpart of\b|\binterior demo/i.test(about)) return false;
  if (/garage|carport|storage room/i.test(row.STRUCTURE_TYPE ?? "")) return false;
  const smallThings = /\b(?:garage|sheds?|carport|pool|deck|porch|canopy|accessory)\b/i.test(about);
  return !smallThings || /dwelling|house|home|building|\bsfd\b|bungalow|storey|store|plaza|church|school/i.test(about);
}

/** What the permit is for, or null for the many that are not a project of their own. */
export function kindOfPermit(row: PermitRow): ProjectKind | null {
  const work = row.WORK ?? "";
  if (work === "Demolition") return isWholeDemolition(row) ? "demolition" : null;
  if (NEW_BUILDINGS.includes(work)) return isNewBuilding(row) ? "new_building" : null;
  if (ALTERATIONS.includes(work)) return isMajorConversion(row) ? "conversion" : null;
  return null;
}

export const isEarlyStart = (row: PermitRow) =>
  EARLY_STARTS.includes(row.WORK ?? "") || (row.PERMIT_TYPE === "Conditional Permit" && NEW_BUILDINGS.includes(row.WORK ?? ""));

/** "23 136130 BLD" and "23 136130 FND" are parts of folder "23 136130". */
export const folderOf = (permit: string) => permit.slice(0, 9);
