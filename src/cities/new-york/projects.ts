import { splitArea } from "./areas";
import type { ProjectKind, Stage, StoredProject } from "../types";
import { titleCase } from "@/lib/text";
import { buildingAddress } from "./addresses";
import { fetchLotRecords, type LotRecord, misplaced } from "./lot-records";
import { lotIdFromNumber, lotIdFromParts } from "./lots";
import { type Filing, onePerBuilding } from "./one-per-building";
import { isOutbuilding, isTrial } from "./outbuildings";
import { plausibleSize } from "./sizes";
import { datasets, fetchAllRows, tableUrl, text } from "./socrata";
import { downloadZoning, isZoningId, zoningSourceUrl } from "./zoning";

const KIND_BY_JOB_TYPE: Record<string, ProjectKind> = {
  "New Building": "new_building",
  "Full Demolition": "demolition",
  "Alteration CO": "conversion",
  "ALT-CO - New Building with Existing Elements to Remain": "conversion",
};

/** Filings before this date are mostly abandoned rather than ongoing. */
const FILED_SINCE = "2022-01-01";

/** What the link to the public record shows. No column here can hold a person's name. */
const SHOWN_COLUMNS = [
  "job_filing_number", "job_type", "filing_status", "house_no", "street_name", "borough", "filing_date",
  "first_permit_date", "signoff_date", "proposed_no_of_stories", "proposed_dwelling_units", "nta", "block", "lot", "bbl",
] as const;

/** Read to judge a filing, but never kept. The description can name people. */
const CHECKED_COLUMNS = [
  "bin", "latitude", "longitude", "job_description", "proposed_height", "total_construction_floor_area",
  "existing_stories", "existing_dwelling_units",
] as const;

type Column = (typeof SHOWN_COLUMNS)[number] | (typeof CHECKED_COLUMNS)[number];
type ProjectRow = Partial<Record<Column, string>> & {
  job_filing_number: string;
  job_type: string;
  filing_status: string;
};

export function stageOf(row: Pick<ProjectRow, "filing_status" | "signoff_date" | "first_permit_date">): Stage | null {
  const status = row.filing_status;
  if (status === "Filing Withdrawn") return null;
  if (row.signoff_date || status === "CO Issued") return "finished";
  if (/^on ?hold/i.test(status)) return "on_hold";
  if (row.first_permit_date) return "approved_to_build";
  if (status === "Approved") return "plans_approved";
  return "proposed";
}

const positive = (value?: string) => {
  const number = Math.round(Number(value));
  return number > 0 ? number : undefined;
};

const day = (value?: string) => value?.slice(0, 10);

/** The public record behind a project, as a table people can read. */
export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  isZoningId(id)
    ? zoningSourceUrl(id)
    : tableUrl(datasets.projects, {
        select: SHOWN_COLUMNS.join(","),
        where: `job_filing_number=${text(id)}`,
      });

const lotIdOf = (row: ProjectRow) =>
  lotIdFromNumber(row.bbl) ?? (row.borough ? lotIdFromParts(row.borough, row.block, row.lot) : undefined);

/** Turns a filing into a project, or into nothing when it is not about a building or cannot be placed. */
export function readFiling(row: ProjectRow, lot?: LotRecord): (Filing & { project: StoredProject }) | null {
  const stage = stageOf(row);
  const kind = KIND_BY_JOB_TYPE[row.job_type];
  if (!stage || !kind || !row.house_no || !row.street_name || !row.borough) return null;

  const isDemolition = kind === "demolition";
  const floorArea = positive(row.total_construction_floor_area);
  const claimedFloors = positive(isDemolition ? row.existing_stories : row.proposed_no_of_stories);
  const description = row.job_description;
  if (isTrial(row.street_name, description)) return null;
  if (isOutbuilding({ kind, houseNumber: row.house_no, floors: claimedFloors, floorArea, description })) return null;

  const claimedHomes = positive(row.proposed_dwelling_units);
  const { floors, homes } = isDemolition
    ? {}
    : plausibleSize({
        floors: claimedFloors,
        homes: claimedHomes,
        height: positive(row.proposed_height),
        floorArea,
        isWholeBuilding: kind === "new_building",
        lot,
      });

  const pin = { lat: Number(row.latitude), lon: Number(row.longitude) };
  const hasPin = Boolean(pin.lat && pin.lon);
  const mistake = hasPin ? misplaced({ ...pin, street: row.street_name }, lot) : null;
  const location = hasPin && mistake !== "pin" ? pin : lot;
  if (!location?.lat || !location.lon) return null;

  const filedOn = day(row.filing_date);
  const project: StoredProject = {
    id: row.job_filing_number,
    kind,
    stage,
    address: buildingAddress(row.house_no, row.street_name),
    district: titleCase(row.borough),
    lotId: mistake === "lot" ? undefined : lotIdOf(row),
    floors,
    homes,
    filedOn,
    permittedOn: day(row.first_permit_date),
    // The neighborhood comes from the pin, so it is wrong together with it.
    area: row.nta && mistake !== "pin" ? splitArea(row.nta) : undefined,
    lat: location.lat,
    lon: location.lon,
  };
  return {
    project,
    kind,
    stage,
    floors,
    homes,
    filedOn,
    buildingId: row.bin,
    houseNumber: row.house_no,
    street: row.street_name,
    floorsBefore: floors && positive(row.existing_stories),
    // A number that was not believed says nothing about a change either.
    homesBefore: claimedHomes && !homes ? undefined : positive(row.existing_dwelling_units),
  };
}

/** Every project in the city that has not been signed off, and those that still wait for their zoning. */
export async function downloadProjects(): Promise<StoredProject[]> {
  const jobTypes = Object.keys(KIND_BY_JOB_TYPE).map(text).join(",");
  const rows = await fetchAllRows<ProjectRow>(datasets.projects, {
    select: [...SHOWN_COLUMNS, ...CHECKED_COLUMNS].join(","),
    // One project has many filings. "-I1" is the first one, and the only one to count.
    where: `job_type in (${jobTypes}) and job_filing_number like '%-I1' and signoff_date is null and filing_date >= '${FILED_SINCE}'`,
  });
  const lots = await fetchLotRecords([...new Set(rows.flatMap((row) => lotIdOf(row) ?? []))]);
  const candidates = rows.flatMap((row) => readFiling(row, lots.get(lotIdOf(row))) ?? []);
  const filed = onePerBuilding(candidates).map(({ project }) => project);
  return [...filed, ...(await downloadZoning(filed))];
}
