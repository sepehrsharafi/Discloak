import { contains } from "@/lib/geo";
import { roundedPoint } from "../records";
import type { ProjectKind, Stage, StoredProject } from "../types";
import { addressFromLine } from "../united-states/addresses";
import { type Filing, onePerSite } from "../united-states/sites";
import { downloadLayer, quoted, recordPage } from "../united-kingdom/arcgis";
import { miami } from ".";
import { PERMITS } from "./open-data";
import { lotIdOf } from "./owners";

/** Older permits have run out or are long finished. */
const ISSUED_SINCE = "2022-01-01";
/** Square feet. Below this, something for a business is a kiosk or a booth. */
const REAL_BUILDING = 1_000;

/** The table also names the contractor, which is left out. */
const LINKED_COLUMNS = [
  "PermitNumber", "ScopeofWork", "WorkItems", "PropertyType", "BuildingPermitStatusDescription", "DeliveryAddress",
  "FolioNumber", "TotalSQFT", "PlanCreatedDate", "IssuedDate",
] as const;
const COLUMNS = [...LINKED_COLUMNS, "Latitude", "Longitude"] as const;

type Row = {
  PermitNumber: string;
  ScopeofWork: string;
  WorkItems: string | null;
  BuildingPermitStatusDescription: string | null;
  DeliveryAddress: string | null;
  FolioNumber: number | null;
  TotalSQFT: number | null;
  PlanCreatedDate: number | null;
  IssuedDate: number | null;
  Latitude: number | null;
  Longitude: number | null;
};

export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  recordPage(PERMITS, `PermitNumber=${quoted(id)}`, LINKED_COLUMNS);

export function stageOf({ BuildingPermitStatusDescription: status }: Pick<Row, "BuildingPermitStatusDescription">): Stage | null {
  if (status === "Final") return "finished";
  if (status === "Hold") return "on_hold";
  return status === "Active" ? "approved_to_build" : null;
}

const HOUSE = /\b(?:SINGLE FAMILY|TWO-FAMILY|TOWN ?HOUSES?|DUPLEX)\b/;
const HOMES = /\b(?:MULTI-FAMILY|APARTMENTS?|CONDO|LODGING UNITS|HOTEL)\b/;
const BUSINESS =
  /\b(?:OFFICE|RETAIL|RESTAURANT|WAREHOUS\w+|SCHOOL|CHURCH|HOSPITAL|PARKING GARAGE|GENERAL COMMERCIAL|MEDICAL|INDUSTRIAL|STORAGE|EDUCATIONAL|DAY ?CARE|RELIGIOUS|RECREATIONAL|COMMUNITY FACILITY|TAVERN|SUPERMARKET)\b/;

export function kindOf(row: Pick<Row, "ScopeofWork" | "WorkItems" | "TotalSQFT">): ProjectKind | null {
  const items = row.WorkItems ?? "";
  if (row.ScopeofWork === "DEMOLITION") return /DEMOLITION - TOTAL|DEMO TOTAL/.test(items) ? "demolition" : null;
  if (HOUSE.test(items) || HOMES.test(items)) return "new_building";
  return BUSINESS.test(items) && (row.TotalSQFT ?? 0) >= REAL_BUILDING ? "new_building" : null;
}

/** The records only say it for houses. */
export function homesOf(items: string | null) {
  if (!items || HOMES.test(items)) return undefined;
  if (/\bSINGLE FAMILY\b/.test(items)) return 1;
  return /\b(?:TWO-FAMILY|DUPLEX)\b/.test(items) ? 2 : undefined;
}

const dayOf = (time: number | null) => (time ? new Date(time).toISOString().slice(0, 10) : undefined);

export function toFiling(row: Row): Filing | null {
  const kind = kindOf(row);
  const stage = stageOf(row);
  const address = addressFromLine((row.DeliveryAddress ?? "").replace(/\s*(?:#|\b(?:UNIT|APT|STE|SUITE)\b).*$/i, ""));
  if (!kind || !stage || !address || !row.Latitude || !row.Longitude) return null;
  const spot = roundedPoint(row.Latitude, row.Longitude);
  // A few permits are pinned to a place a hundred kilometers away.
  if (!contains(miami.bounds, spot)) return null;
  return {
    keys: [address],
    project: {
      id: row.PermitNumber,
      kind,
      stage,
      address,
      district: "Miami",
      lotId: lotIdOf(row.FolioNumber),
      homes: kind === "new_building" ? homesOf(row.WorkItems) : undefined,
      filedOn: dayOf(row.PlanCreatedDate),
      permittedOn: dayOf(row.IssuedDate),
      ...spot,
    },
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const rows = await downloadLayer<Row>(PERMITS, {
    // "B001" is the permit for the building itself. The others are for its pipes and wires.
    where: `ScopeofWork IN ('NEW CONSTRUCTION','DEMOLITION') AND PermitNumber LIKE '%B001' AND IssuedDate>=DATE '${ISSUED_SINCE}'`,
    outFields: COLUMNS,
  });
  return onePerSite(rows.flatMap(({ attributes }) => toFiling(attributes) ?? []));
}
