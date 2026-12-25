import { monthsAgo, positive, roundedPoint } from "../records";
import type { ProjectKind, Stage, StoredProject } from "../types";
import { request } from "../canada-east/request";
import { downloadLayer, quoted, recordPage } from "../united-kingdom/arcgis";
import { addressFromLine } from "../united-states/addresses";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { type Filing, onePerSite } from "../united-states/sites";
import { CERTIFICATES, DEVELOPMENTS, lotIdOf, NEIGHBORHOODS, PERMITS } from "./open-data";

/** Many permits are never closed. Even large buildings are there after four years. */
const MONTHS_SHOWN = 48;
/** A certificate soon after the permit still belongs to the building that was there before. */
const DAYS_TO_BUILD = 180;
/** The newest edition of the list of large projects. The older ones are history. */
const EDITION = "2024-2025";

/** The table also names owners and applicants. They are never asked for. */
const LINKED_COLUMNS = ["PERMIT_ID", "PERMIT_SUBTYPE_NAME", "APPLICATION_STATUS_NAME", "FULL_ADDRESS", "ISSUE_DATE", "SSL"] as const;
const PERMIT_COLUMNS = [
  ...LINKED_COLUMNS, "DESC_OF_WORK", "MARADDRESSREPOSITORYID", "NEIGHBORHOODCLUSTER", "LATITUDE", "LONGITUDE",
] as const;
export type PermitRow = {
  PERMIT_ID: string;
  PERMIT_SUBTYPE_NAME: string;
  APPLICATION_STATUS_NAME: string | null;
  FULL_ADDRESS: string | null;
  ISSUE_DATE: number | null;
  SSL: string | null;
  DESC_OF_WORK: string | null;
  MARADDRESSREPOSITORYID: number | null;
  NEIGHBORHOODCLUSTER: string | null;
  LATITUDE: number | null;
  LONGITUDE: number | null;
};

const DEVELOPMENT_COLUMNS = [
  "PROJECTNAME", "PROJECTTYPE", "STATUS", "UNITS", "ESTDELIVERY", "MAR_MATCHADDRESS", "MAR_ID", "SSL", "LATITUDE", "LONGITUDE", "GLOBALID",
] as const;
export type DevelopmentRow = {
  PROJECTNAME: string;
  PROJECTTYPE: string | null;
  STATUS: string;
  UNITS: number | null;
  ESTDELIVERY: string | null;
  MAR_MATCHADDRESS: string | null;
  MAR_ID: string | null;
  SSL: string | null;
  LATITUDE: number | null;
  LONGITUDE: number | null;
  GLOBALID: string;
};

/** Permits have numbers such as "B2503994". They are kept with the layer they are in: "18-B2503994". */
export function projectSourceUrl({ id }: Pick<StoredProject, "id">) {
  const [, layer, permit] = id.match(/^(\d+)-([A-Z]+\d+)$/) ?? [];
  return permit
    ? recordPage(`${PERMITS}/${layer}`, `PERMIT_ID=${quoted(permit)}`, LINKED_COLUMNS)
    : recordPage(DEVELOPMENTS, `GLOBALID=${quoted(`{${id}}`)}`, DEVELOPMENT_COLUMNS);
}

export function stageOfPermit({ APPLICATION_STATUS_NAME: status }: Pick<PermitRow, "APPLICATION_STATUS_NAME">): Stage | null {
  if (status === "COMPLETED") return "finished";
  return status === "PERMIT ISSUED" ? "approved_to_build" : null;
}

const NOT_A_BUILDING = /\b(?:shed|garage only|trellis|pergola|gazebo|temporary|trailers?|tents?|retaining wall|canopy|kiosk|pool|trash enclosure|transformer)\b/i;
const WHOLE_BUILDING = /\b(?:famil(?:y|ies)|dwellings?|townho\w+|apartments?|units?|stor(?:y|ies)|residen\w+|house|building|hotel|school|office)\b/i;
const CHANGE = /^\W*(?:historic(?: district)?\W*)?(?:(?:permit )?revision|amend|addendum|supplement)/i;

export function kindOfPermit(row: Pick<PermitRow, "PERMIT_SUBTYPE_NAME" | "DESC_OF_WORK">): ProjectKind | null {
  const work = (row.DESC_OF_WORK ?? "").replace(/\s+/g, " ").trim();
  if (row.PERMIT_SUBTYPE_NAME === "RAZE") return /\b(?:garage|shed)\b/i.test(work) && !/\b(?:house|dwelling|residence|building|famil\w+)\b/i.test(work) ? null : "demolition";
  if (CHANGE.test(work)) return null;
  return NOT_A_BUILDING.test(work) && !WHOLE_BUILDING.test(work) ? null : "new_building";
}

/** "Q1 26" and "2030" become a year. */
export function yearIn(delivery: string | null) {
  const digits = delivery?.match(/\b(20\d{2}|\d{2})$/)?.[1];
  return digits && Number(digits.padStart(4, "20"));
}

export function stageOfDevelopment(row: Pick<DevelopmentRow, "STATUS" | "ESTDELIVERY">, thisYear = new Date().getUTCFullYear()): Stage | null {
  const year = yearIn(row.ESTDELIVERY);
  // The list is not kept up to date, so what should be there by now probably is.
  if (year ? year < thisYear : row.STATUS !== "Pipeline") return null;
  if (row.STATUS === "Under Construction") return "approved_to_build";
  return row.STATUS === "Pipeline" ? "proposed" : null;
}

const OLD_BUILDING = /moderni[sz]|renovat|rehab|reconstruct|restoration|streetscape|\bpark$|playground|bridge$/i;
const kindOfDevelopment = ({ PROJECTNAME: name }: DevelopmentRow): ProjectKind | null =>
  OLD_BUILDING.test(name) ? null : /conversion|adaptive/i.test(name) ? "conversion" : "new_building";

/** "5354 28TH ST NW, WASHINGTON, DC 20015", sometimes with an apartment behind the quadrant. */
const siteAddress = (recorded: string | null) =>
  addressFromLine((recorded ?? "").split(",")[0].replace(/^(.* (?:NW|NE|SW|SE)) .*$/, "$1"));

const dayOf = (time: number | null) => (time ? new Date(time).toISOString().slice(0, 10) : undefined);
const spotKey = (id: string | number | null) => (id ? [`spot ${id}`] : []);

type Known = { neighborhoods: Map<string, string[]>; certificates: Map<string, string> };

/** A townhome from a catalogue is described at length, but not counted. */
const homesOf = (work: string) => homesIn(work) ?? (/\ba[n ].{0,30}\btownho(?:me|use)\b/i.test(work) ? 1 : undefined);

export function fromPermit(row: PermitRow, layer: number, { neighborhoods, certificates }: Known): Filing | null {
  const kind = kindOfPermit(row);
  const stage = stageOfPermit(row);
  const address = siteAddress(row.FULL_ADDRESS);
  if (!kind || !stage || !address || !row.LATITUDE || !row.LONGITUDE) return null;
  const work = row.DESC_OF_WORK ?? "";
  const issued = dayOf(row.ISSUE_DATE);
  const certified = certificates.get(String(row.MARADDRESSREPOSITORYID));
  const isDone = kind !== "demolition" && certified && issued && Date.parse(certified) - Date.parse(issued) > DAYS_TO_BUILD * 86_400_000;
  return {
    keys: [address, ...spotKey(row.MARADDRESSREPOSITORYID)],
    project: {
      id: `${layer}-${row.PERMIT_ID}`,
      kind,
      stage: isDone ? "finished" : stage,
      address,
      district: "Washington",
      lotId: lotIdOf(row.SSL),
      floors: kind === "new_building" ? floorsIn(work) : undefined,
      homes: kind === "new_building" ? homesOf(work) : undefined,
      permittedOn: issued,
      area: neighborhoods.get(row.NEIGHBORHOODCLUSTER ?? ""),
      ...roundedPoint(row.LATITUDE, row.LONGITUDE),
    },
  };
}

export function fromDevelopment(row: DevelopmentRow, thisYear?: number): Filing | null {
  const kind = kindOfDevelopment(row);
  const stage = stageOfDevelopment(row, thisYear);
  const address = /block/i.test(row.MAR_MATCHADDRESS ?? "") ? null : siteAddress(row.MAR_MATCHADDRESS);
  if (!kind || !stage || !address || !row.LATITUDE || !row.LONGITUDE) return null;
  return {
    keys: [address, ...spotKey(row.MAR_ID)],
    project: {
      id: row.GLOBALID.replace(/[{}]/g, ""),
      kind,
      stage,
      address,
      district: "Washington",
      lotId: lotIdOf(row.SSL),
      // Rooms of a hotel are units too.
      homes: row.PROJECTTYPE === "Hospitality" ? undefined : positive(row.UNITS),
      ...roundedPoint(row.LATITUDE, row.LONGITUDE),
    },
  };
}

/** The layers of the years that count, by number. The numbers follow no order. */
async function permitLayers() {
  const response = await request(`${PERMITS}?f=json`, { timeout: 30_000 });
  const { layers } = (await response.json()) as { layers: { id: number; name: string }[] };
  return layers.filter(({ name }) => Number(name.match(/^Building Permits - (\d{4})$/)?.[1]) >= Number(monthsAgo(MONTHS_SHOWN).slice(0, 4))).map(({ id }) => id);
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const since = monthsAgo(MONTHS_SHOWN);
  const [layers, clusters, developments, certified] = await Promise.all([
    permitLayers(),
    downloadLayer<{ NAME: string; NBH_NAMES: string }>(NEIGHBORHOODS, { where: "1=1", outFields: ["NAME", "NBH_NAMES"] }),
    downloadLayer<DevelopmentRow>(DEVELOPMENTS, { where: `REPORT_EDITION_YEAR='${EDITION}'`, outFields: DEVELOPMENT_COLUMNS }),
    downloadLayer<{ MAR_ID: number | null; ISSUE_DATE: number }>(CERTIFICATES, {
      where: `ISSUE_DATE>=DATE '${since}'`,
      outFields: ["MAR_ID", "ISSUE_DATE"],
    }),
  ]);
  const certificates = new Map<string, string>();
  for (const { attributes: { MAR_ID, ISSUE_DATE } } of certified) {
    const day = dayOf(ISSUE_DATE)!;
    if (MAR_ID && day > (certificates.get(String(MAR_ID)) ?? "")) certificates.set(String(MAR_ID), day);
  }
  const neighborhoods = new Map(clusters.map(({ attributes: { NAME, NBH_NAMES } }) => [NAME, NBH_NAMES.split(/,\s*/)]));
  const filings: Filing[] = [];
  for (const layer of layers) {
    const rows = await downloadLayer<PermitRow>(`${PERMITS}/${layer}`, {
      where: `PERMIT_SUBTYPE_NAME IN ('NEW BUILDING','FOUNDATION ONLY','RAZE') AND ISSUE_DATE>=DATE '${since}'`,
      outFields: PERMIT_COLUMNS,
    });
    filings.push(...rows.flatMap(({ attributes }) => fromPermit(attributes, layer, { neighborhoods, certificates }) ?? []));
  }
  return onePerSite([...filings, ...developments.flatMap(({ attributes }) => fromDevelopment(attributes) ?? [])]);
}
