import { positive, roundedPoint } from "../records";
import type { ProjectKind, Stage, StoredProject } from "../types";
import { centerOf, downloadLayer, quoted, recordPage, type Shape } from "../united-kingdom/arcgis";
import { addressLayers } from "../united-states/address-layers";
import { dayOfTime, isProbablyDone, projectsIn, siteAddress } from "../united-states/permits";
import type { Filing } from "../united-states/sites";
import { withWholeStreets } from "../united-states/whole-streets";
import { denver } from ".";

const DENVER = "https://services1.arcgis.com/zdB7qR0BtYrg0Xpl/arcgis/rest/services";
const LAYERS = {
  RESCON: `${DENVER}/ODC_DEV_RESIDENTIALCONSTPERMIT_P/FeatureServer/316`,
  COMMCON: `${DENVER}/ODC_DEV_COMMERCIALCONSTPERMIT_P/FeatureServer/317`,
  DEMO: `${DENVER}/ODC_DEV_DEMOLITIONPERMIT_P/FeatureServer/318`,
};
/** Older permits have run out or are long finished. */
const ISSUED_SINCE = "2022-01-01";

/** The tables also name contractors. They are never asked for. */
const COLUMNS = [
  "PERMIT_NUM", "CLASS", "ADDRESS", "DATE_RECEIVED", "DATE_ISSUED", "FINAL_DATE", "CANCEL", "DATE_CO_ISSUED", "UNITS", "NEIGHBORHOOD",
] as const;

type Row = {
  PERMIT_NUM: string;
  CLASS: string | null;
  ADDRESS: string | null;
  DATE_RECEIVED: number | null;
  DATE_ISSUED: number | null;
  FINAL_DATE: number | null;
  CANCEL: number | null;
  DATE_CO_ISSUED: number | null;
  UNITS: string | null;
  NEIGHBORHOOD: string | null;
};

/** "2026-RESCON-0003136" says which table it is from. */
export function projectSourceUrl({ id }: Pick<StoredProject, "id">) {
  const table = id.split("-")[1] as keyof typeof LAYERS;
  return recordPage(LAYERS[table] ?? LAYERS.COMMCON, `PERMIT_NUM=${quoted(id)}`, COLUMNS);
}

export function stageOf(row: Pick<Row, "PERMIT_NUM" | "CANCEL" | "FINAL_DATE" | "DATE_CO_ISSUED" | "DATE_ISSUED">): Stage | null {
  if (row.CANCEL) return null;
  if (row.FINAL_DATE || row.DATE_CO_ISSUED) return "finished";
  // Most permits for houses are never closed.
  return row.PERMIT_NUM.includes("RESCON") && isProbablyDone(dayOfTime(row.DATE_ISSUED), 1) ? "finished" : "approved_to_build";
}

export function toFiling(row: Row, shape: Shape | undefined, kind: ProjectKind): Filing | null {
  const stage = stageOf(row);
  const address = siteAddress(row.ADDRESS?.replace(/ (?:\d+ BLDG|SF[RD]|ADU|(?:1\/2 )?DUPLEX|TOWNHOME)\b.*$|(?<=\d(?:ST|ND|RD|TH)) \d+$/i, ""));
  const spot = centerOf(shape);
  // "1250 S CLARKSON ST GARAGE" is the only sign of what will be new there.
  if (!stage || !address || !spot || /\b(?:gar|garage|carport|shed)\b/i.test(row.ADDRESS ?? "")) return null;
  return {
    keys: [address],
    project: {
      id: row.PERMIT_NUM,
      kind,
      stage,
      address,
      district: "Denver",
      homes: kind === "new_building" ? positive(row.UNITS) : undefined,
      filedOn: dayOfTime(row.DATE_RECEIVED),
      permittedOn: dayOfTime(row.DATE_ISSUED),
      area: row.NEIGHBORHOOD ? [row.NEIGHBORHOOD] : undefined,
      ...roundedPoint(spot.lat, spot.lon),
    },
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const since = `DATE_ISSUED>=DATE '${ISSUED_SINCE}'`;
  const download = (layer: string, where: string) => downloadLayer<Row>(layer, { where, outFields: COLUMNS, shapes: true });
  const isNew = `${since} AND UPPER(CLASS) IN ('NEW BUILDING','1 - NEW BUILDING')`;
  const [houses, larger, demolitions] = await Promise.all([
    download(LAYERS.RESCON, isNew),
    download(LAYERS.COMMCON, isNew),
    download(LAYERS.DEMO, `${since} AND UPPER(CLASS) LIKE '%WRECK%'`),
  ]);
  const projects = projectsIn(denver, [
    ...[...houses, ...larger].flatMap(({ attributes, geometry }) => toFiling(attributes, geometry, "new_building") ?? []),
    ...demolitions.flatMap(({ attributes, geometry }) => toFiling(attributes, geometry, "demolition") ?? []),
  ]);
  return withWholeStreets(addressLayers.denver, projects);
}
