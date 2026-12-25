import { day, earliest, largest } from "../records";
import type { ProjectKind } from "../types";
import { readAddress, type StreetAddress } from "./addresses";
import { breaksGround, cleanText, floorsIn, homesIn, isForStudents, kindOfWorks } from "./descriptions";
import { datasets, fetchExport } from "./open-data";

/** Large buildings get a permit per stage, so the first one can be years old. */
const FIRST_YEAR = 2018;

/** Smaller jobs that need piles are walls, basements and light poles. */
const LARGE_JOB = 5_000_000;

type PermitRow = {
  council_ref: string;
  /** For a permit the day it was issued, for a certificate the day of the final check. */
  issue_date: string;
  /** The permit runs out on this day. */
  completed_by_date: string | null;
  address: string;
  desc_of_works: string | null;
  estimated_cost_of_works: number | null;
  permit_certificate_type: string;
};

const COLUMNS: (keyof PermitRow)[] = [
  "council_ref", "issue_date", "completed_by_date", "address", "desc_of_works", "estimated_cost_of_works",
  "permit_certificate_type",
];

/** One job with all its stages, amendments and certificates. */
export type Permit = {
  /** "BP-2025-171". Later stages are "BP-2025-171/1" and so on. */
  id: string;
  kind: ProjectKind;
  addresses: StreetAddress[];
  /** Undefined when the first stage is older than the download. */
  issuedOn?: string;
  runsUntil?: string;
  /** The final certificate, once it is newer than every permit. */
  finishedOn?: string;
  cost: number;
  floors?: number;
  homes?: number;
  forStudents: boolean;
};

/** Work has to be done before the permit runs out. After that nobody can tell what happened. */
export const isLive = ({ finishedOn, runsUntil }: Pick<Permit, "finishedOn" | "runsUntil">, today: string) =>
  !finishedOn && runsUntil !== undefined && runsUntil >= today;

const latest = (dates: (string | undefined)[]) => dates.filter((date) => date !== undefined).toSorted().at(-1);

const yearOf = (id: string) => Number(id.match(/^BP-(\d{4})-/)?.[1]);

/** Tenants, flats and single floors. Nobody converts a whole building from "Level 3". */
const PART_OF_BUILDING = /\b(?:level|unit|shop|suite|part|tenancy|flat|ground|basement|bmt|gnd|lvl)\b/i;

export function toPermit(id: string, rows: PermitRow[], today: string): Permit | null {
  const descriptions = [...new Set(rows.map((row) => cleanText(row.desc_of_works)))];
  const cost = Math.max(...rows.map((row) => row.estimated_cost_of_works ?? 0));
  const kind = kindOfWorks(descriptions) ?? (cost >= LARGE_JOB && breaksGround(descriptions) ? "new_building" : null);
  const addresses = [...new Set(rows.map((row) => row.address))].map(readAddress).filter((address) => address !== null);
  if (!kind || addresses.length === 0) return null;
  if (kind !== "new_building" && addresses.every(({ prefix }) => PART_OF_BUILDING.test(prefix))) return null;

  const isPermit = (row: PermitRow) => row.permit_certificate_type === "Building Permit";
  // A handful of dates lie in the future, where someone typed the wrong year.
  const issueDates = rows.filter(isPermit).map((row) => day(row.issue_date)).filter((date) => date && date <= today);
  const certifiedOn = latest(rows.filter((row) => !isPermit(row)).map((row) => day(row.issue_date)));
  const lastIssuedOn = latest(issueDates);
  return {
    id,
    kind,
    addresses,
    issuedOn: yearOf(id) >= FIRST_YEAR ? earliest(issueDates) : undefined,
    runsUntil: latest(rows.map((row) => day(row.completed_by_date))),
    finishedOn: certifiedOn && (!lastIssuedOn || certifiedOn >= lastIssuedOn) ? certifiedOn : undefined,
    cost,
    floors: largest(descriptions.map(floorsIn)),
    homes: largest(descriptions.map(homesIn)),
    forStudents: descriptions.some(isForStudents),
  };
}

/** Every permit since 2018 for a new building, a demolition or a major conversion. */
export async function downloadPermits(today: string): Promise<Permit[]> {
  const rows = await fetchExport<PermitRow>(datasets.permits, {
    select: COLUMNS.join(","),
    where: `issue_date >= date'${FIRST_YEAR}-01-01'`,
  });
  const jobs = Map.groupBy(rows, (row) => row.council_ref.split("/")[0]);
  return [...jobs].map(([id, stages]) => toPermit(id, stages, today)).filter((permit) => permit !== null);
}
