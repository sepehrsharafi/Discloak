import { locateAll } from "../canada-west/locator";
import { monthsAgo, roundedPoint } from "../records";
import type { LatLon, ProjectKind, Stage, StoredProject } from "../types";
import { downloadLongTable, quoted, recordPage } from "../united-kingdom/arcgis";
import { locateInLayer } from "../united-states/address-layer";
import { addressLayers } from "../united-states/address-layers";
import { dayOfTime, projectsIn, siteAddress } from "../united-states/permits";
import type { Filing } from "../united-states/sites";
import { lasVegas } from ".";
import { LOCATOR } from "./places";

const PERMITS =
  "https://services1.arcgis.com/F1v0ufATbBQScMtY/arcgis/rest/services/OpenData_Building_Permits_/FeatureServer/0";
/** Older permits have run out or are long finished. */
const MONTHS_SHOWN = { ProdHome: 24, MultiFam: 48, Building: 48 };

/** The table also names owners and applicants. They are never asked for. */
const COLUMNS = [
  "APNO", "APTYPE", "WORKTYPE", "BLDGAPPLSTATUS", "ISSDTTM", "STNO", "PREDIR", "STNAME", "SUFFIX", "POSTDIR", "CODE_ANALYSIS", "MISC_FEES",
] as const;

type Row = {
  APNO: string;
  WORKTYPE: string;
  BLDGAPPLSTATUS: string | null;
  ISSDTTM: number | null;
  STNO: number | null;
  PREDIR: string | null;
  STNAME: string | null;
  SUFFIX: string | null;
  POSTDIR: string | null;
  CODE_ANALYSIS: string | null;
  MISC_FEES: string | null;
};

export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) => recordPage(PERMITS, `APNO=${quoted(id)}`, COLUMNS);

export function stageOf({ BLDGAPPLSTATUS: status }: Pick<Row, "BLDGAPPLSTATUS">): Stage | null {
  if (status === "Closed") return "finished";
  return status === "Issued" ? "approved_to_build" : null;
}

/** "Offices etc. - Complete" is a new building, "Offices etc. - Tenant Improvement" is not. */
const WHOLE_BUILDING = /- Complete\b|\bShell\b|Single-Family (?:Custom|Tract|Production)|\bHighrise\b/i;
const NOT_A_BUILDING = /casita|garage|carport|patio|\bTI\b|tenant|accessory|storage shed|U -|utility/i;

export function kindOf(row: Pick<Row, "WORKTYPE" | "CODE_ANALYSIS" | "MISC_FEES">): ProjectKind | null {
  // Every house of a builder who puts up the same one many times.
  if (row.WORKTYPE === "ProdHome") return "new_building";
  const use = row.CODE_ANALYSIS ?? "";
  if (WHOLE_BUILDING.test(use) && !NOT_A_BUILDING.test(use)) return "new_building";
  return !use && /\| DEMOLITION\b/.test(row.MISC_FEES ?? "") ? "demolition" : null;
}

const addressOf = (row: Row) => siteAddress([row.STNO, row.PREDIR, row.STNAME, row.SUFFIX, row.POSTDIR].filter(Boolean).join(" "));

export function toFiling(row: Row, spots: Map<string, LatLon>): Filing | null {
  const kind = kindOf(row);
  const stage = stageOf(row);
  const address = addressOf(row);
  const spot = address && spots.get(address);
  if (!kind || !stage || !spot) return null;
  const isHouse = row.WORKTYPE === "ProdHome" || /single-family/i.test(row.CODE_ANALYSIS ?? "");
  return {
    keys: [address],
    project: {
      id: row.APNO,
      kind,
      stage,
      address,
      district: "Las Vegas",
      homes: kind === "new_building" && isHouse ? 1 : undefined,
      permittedOn: dayOfTime(row.ISSDTTM),
      ...roundedPoint(spot.lat, spot.lon),
    },
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const rows: Row[] = [];
  for (const [type, months] of Object.entries(MONTHS_SHOWN)) {
    const permits = await downloadLongTable<Row>(PERMITS, {
      where: `ISSDTTM>=DATE '${monthsAgo(months)}' AND WORKTYPE='${type}' AND BLDGAPPLSTATUS='Issued'`,
      outFields: COLUMNS,
    });
    rows.push(...permits.filter(kindOf));
  }
  const addresses = rows.flatMap((row) => addressOf(row) ?? []);
  const spots = await locateAll(LOCATOR, addresses);
  // The city takes a while to list new streets. The county has most of them.
  const missing = addresses.filter((address) => !spots.has(address));
  const inCounty = await locateInLayer(addressLayers["las-vegas"], missing);
  for (const address of missing) {
    const spot = inCounty(address);
    if (spot) spots.set(address, spot);
  }
  return projectsIn(lasVegas, rows.flatMap((row) => toFiling(row, spots) ?? []));
}
