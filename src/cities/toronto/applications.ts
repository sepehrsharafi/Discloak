import type { ProjectKind, Stage } from "../types";
import { fetchRecords } from "../canada-east/ckan";
import { request } from "../canada-east/request";
import { readFloors, readHomes } from "./descriptions";

/** Planning applications, one row per address. The columns that name a contact are never asked for. */
export const APPLICATIONS = "8907d8ed-c515-4ce9-b674-9f8c6eefcf0d";

const FIELDS = [
  "APPLICATION_TYPE", "APPLICATION#", "STREET_NUM", "STREET_NAME", "STREET_TYPE", "STREET_DIRECTION",
  "DATE_SUBMITTED", "STATUS", "X", "Y", "DESCRIPTION", "FOLDERRSN", "WARD_NUMBER", "PARENT_FOLDER_NUMBER",
] as const;

export type ApplicationRow = Record<(typeof FIELDS)[number], string | null>;

/** Rezonings and site plans describe buildings. The other types only divide land or ownership. */
export const fetchApplications = () =>
  fetchRecords<ApplicationRow>("toronto", APPLICATIONS, { fields: FIELDS, filters: { APPLICATION_TYPE: ["OZ", "SA"] } });

/** The layer behind the city's own map of applications. */
const APPLICATION_MAP =
  "https://services3.arcgis.com/b9WvedVPoizGfvfD/arcgis/rest/services/COTGEO_IBMS_AIC_POINT/FeatureServer/0/query";
const AT_ONCE = 500;

/** An application's page on the city's site needs two ids. The dataset has the first, this finds the second. */
export async function fetchPropertyIds(folderIds: string[]) {
  const propertyOf = new Map<string, number>();
  for (let i = 0; i < folderIds.length; i += AT_ONCE) {
    const response = await request(APPLICATION_MAP, {
      method: "POST",
      body: new URLSearchParams({
        f: "json",
        where: `FOLDERRSN IN (${folderIds.slice(i, i + AT_ONCE).map(Number).join(",")}) AND PROPERTYRSN = MAINPROPERTYRSN`,
        outFields: "FOLDERRSN,PROPERTYRSN",
        returnGeometry: "false",
      }),
      timeout: 30_000,
    });
    const { features } = (await response.json()) as {
      features?: { attributes: { FOLDERRSN: number; PROPERTYRSN: number } }[];
    };
    if (!features) throw new Error("The map of applications could not answer");
    for (const { attributes } of features) {
      const folder = String(attributes.FOLDERRSN);
      // Any property of the site opens the page. Always the same one keeps the project's id the same.
      propertyOf.set(folder, Math.min(attributes.PROPERTYRSN, propertyOf.get(folder) ?? Infinity));
    }
  }
  return propertyOf;
}

export const isSitePlan = (row: ApplicationRow) => row.APPLICATION_TYPE === "SA";

const WAITING = /^(?:under review|application received|circulated|appeal received|omb appeal)$/i;
const APPROVED = /^(?:council approved|omb approved|noac issued|approved|final approval completed)$/i;

/**
 * "OMB" is the provincial appeal tribunal. "Closed" says nothing about the
 * outcome, so those are left out along with the refused ones.
 */
export function stageOfApplication(status: string | null): Stage | null {
  const tidy = status?.trim() ?? "";
  if (WAITING.test(tidy)) return "proposed";
  return APPROVED.test(tidy) ? "plans_approved" : null;
}

const NOT_A_PROJECT = /temporary|placeholder|telecommunication|administrative|previously[- ]approved|outdoor storage/i;
const CONVERSION = /\badaptive re-?use\b|\bconver(?:t|ts|ting|sion)\b|\bre-?purpos\w*|\bretrofit/i;
/** Turning a site from offices to housing on paper is a conversion of land, not of a building. */
const PAPER_CONVERSION = /employment[\w\s]{0,20}conversion|conversion request|condominium conversion/gi;
const NEW_BUILDING =
  /\b(?:new|construct\w*|propos\w*|develop\w*|permit)\b[^.]{0,80}\b(?:buildings?|towers?|facility|school|library|warehouse|hotel|church|hospital|townhouses?|dwellings?|centre)\b/i;

const isAddition = (about: string) => /\baddition\b/i.test(about) && !/\bnew\b[^.]{0,60}\b(?:building|tower)s?\b/i.test(about);

/** What the application describes. Many only change a rule or an older plan. */
export function kindOfApplication(description: string): ProjectKind | null {
  const about = description.replace(PAPER_CONVERSION, "");
  const floors = readFloors(about);
  const homes = readHomes(about);
  if (floors === undefined && homes === undefined && NOT_A_PROJECT.test(about)) return null;
  if (floors === undefined && (CONVERSION.test(about) || isAddition(about))) return (homes ?? 0) >= 3 ? "conversion" : null;
  return floors !== undefined || homes !== undefined || NEW_BUILDING.test(about) ? "new_building" : null;
}
