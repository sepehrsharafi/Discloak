import type { LatLon, ProjectKind, Stage, StoredProject } from "../types";
import { type Boundary, nameAt } from "../canada-east/boundaries";
import { fetchRecords, torontoRecordUrl } from "../canada-east/ckan";
import { distanceBetween } from "@/lib/geo";
import { titleCase } from "@/lib/text";
import {
  type ApplicationRow, APPLICATIONS, fetchApplications, fetchPropertyIds, isSitePlan, kindOfApplication, stageOfApplication,
} from "./applications";
import { readFloors, readHomes } from "./descriptions";
import { fromGrid } from "./grid";
import { fetchPermits, folderOf, homesOf, isEarlyStart, kindOfPermit, PERMITS, type PermitRow, stageOfPermit } from "./permits";
import { fullAddress, listedAddress, normalizeAddress } from "./streets";

const ADDRESS_POINTS = "0b3756af-9caf-4f0f-ac28-9c6617adede4";
const NEIGHBOURHOODS = "5e6095fc-1bef-4776-887c-28d37f722c51";
const FORMER_CITIES = "f82dbe76-928e-4cec-8147-a21882f575e2";

/** Older records are mostly abandoned rather than ongoing. */
const SINCE = "2022-01-01";
const PROGRESS: Stage[] = ["on_hold", "proposed", "plans_approved", "approved_to_build"];

const PERMIT_COLUMNS = [
  "PERMIT_NUM", "PERMIT_TYPE", "STRUCTURE_TYPE", "WORK", "STREET_NUM", "STREET_NAME", "STREET_TYPE", "STREET_DIRECTION",
  "APPLICATION_DATE", "ISSUED_DATE", "STATUS", "DWELLING_UNITS_CREATED",
];
const APPLICATION_COLUMNS = [
  "APPLICATION_TYPE", "APPLICATION#", "STREET_NUM", "STREET_NAME", "STREET_TYPE", "STREET_DIRECTION", "DATE_SUBMITTED", "STATUS",
];
const APPLICATION_PAGE = "https://www.toronto.ca/city-government/planning-development/application-details/";

/**
 * Most applications have a page on the city's site, found by two ids: "5695328-440298".
 * The others, and permits, have a public record. It is limited to columns without names.
 */
export function projectSourceUrl({ id, address }: Pick<StoredProject, "id" | "address">) {
  const [folder, property] = id.split("-");
  if (property) return `${APPLICATION_PAGE}?${new URLSearchParams({ id: folder, pid: property, title: address.replaceAll(" ", "-") })}`;
  if (/^\d+$/.test(id)) return torontoRecordUrl(APPLICATIONS, { FOLDERRSN: id }, APPLICATION_COLUMNS);
  return torontoRecordUrl(PERMITS, { PERMIT_NUM: id }, PERMIT_COLUMNS);
}

const day = (value: string | null | undefined) => value?.slice(0, 10) || undefined;
const earliest = (days: (string | undefined)[]) => days.filter((value) => value !== undefined).sort()[0];
const furthest = (stages: Stage[]) => stages.reduce((a, b) => (PROGRESS.indexOf(b) > PROGRESS.indexOf(a) ? b : a));

type Address = Pick<PermitRow, "STREET_NUM" | "STREET_NAME" | "STREET_TYPE" | "STREET_DIRECTION">;

const addressLine = (row: Address) =>
  [row.STREET_NUM, row.STREET_NAME, row.STREET_TYPE, row.STREET_DIRECTION]
    .map((part) => part?.trim() ?? "")
    .filter(Boolean)
    .join(" ");

function groupBy<Item>(items: Item[], keyOf: (item: Item) => string) {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    const key = keyOf(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.values()];
}

/* ---------- Building permits ---------- */

type Candidate = {
  project: Omit<StoredProject, "lat" | "lon" | "district" | "area">;
  /** Everything that can tie a permit to a planning application. */
  ward: string;
  addresses: string[];
  mentions: string;
  /** The city's id for the address, and the address as its list writes it. */
  addressId?: string;
  listedAs?: string;
  location?: LatLon;
};

type LivePermit = { row: PermitRow; kind: ProjectKind; stage: Stage; permittedOn?: string };

function livePermits(rows: PermitRow[]): LivePermit[] {
  const started = new Map<string, string | undefined>();
  for (const row of rows) {
    if (!isEarlyStart(row) || stageOfPermit(row) !== "approved_to_build") continue;
    const folder = folderOf(row.PERMIT_NUM ?? "");
    started.set(folder, earliest([started.get(folder), day(row.ISSUED_DATE)]));
  }
  return rows.flatMap((row) => {
    if ((row.APPLICATION_DATE ?? "") < SINCE && (row.ISSUED_DATE ?? "") < SINCE) return [];
    const kind = kindOfPermit(row);
    const folder = folderOf(row.PERMIT_NUM ?? "");
    const mayStart = kind === "new_building" && started.has(folder);
    const stage = mayStart ? "approved_to_build" : stageOfPermit(row);
    const permittedOn = earliest([day(row.ISSUED_DATE), mayStart ? started.get(folder) : undefined]);
    return kind && stage ? [{ row, kind, stage, permittedOn }] : [];
  });
}

/** A block of 40 townhouses is 40 permits at one address, but one project. */
function mergePermits(permits: LivePermit[]): Candidate {
  const complete = permits.filter(({ row }) => row.PERMIT_TYPE !== "Conditional Permit");
  const counted = complete.length > 0 ? complete : permits;
  const [{ row, kind }] = counted.toSorted(
    (a, b) => PROGRESS.indexOf(b.stage) - PROGRESS.indexOf(a.stage) || homesOf(b.row) - homesOf(a.row),
  );
  const about = permits.map((permit) => permit.row.DESCRIPTION ?? "");
  const isDemolition = kind === "demolition";
  const line = addressLine(row);
  return {
    project: {
      id: row.PERMIT_NUM!,
      kind,
      stage: furthest(permits.map(({ stage }) => stage)),
      address: fullAddress(line),
      floors: kind === "new_building" ? Math.max(0, ...about.map((text) => readFloors(text) ?? 0)) || undefined : undefined,
      homes: isDemolition ? undefined : counted.reduce((sum, permit) => sum + homesOf(permit.row), 0) || undefined,
      filedOn: earliest(permits.map((permit) => day(permit.row.APPLICATION_DATE))),
      permittedOn: earliest(permits.map((permit) => permit.permittedOn)),
    },
    // "N1721" is grid 21 of ward 17.
    ward: row.WARD_GRID?.slice(1, 3) ?? "",
    addresses: [normalizeAddress(line)],
    mentions: about.join(" "),
    addressId: row.GEO_ID?.trim() || undefined,
    // The first of "357-359 Crawford St".
    listedAs: listedAddress(line).replace(/^(\d+)-\d+/, "$1"),
  };
}

const permitCandidates = (rows: PermitRow[]) =>
  groupBy(livePermits(rows), ({ row, kind }) => `${kind}|${row.GEO_ID?.trim() || addressLine(row)}`).map(mergePermits);

/* ---------- Planning applications ---------- */

type Application = Candidate & { folder: string; sitePlan: boolean };

/**
 * The first number on the street where the site has most of its addresses. The
 * city lists them in a new order every day, and a page must keep its address.
 */
export function mainAddress(rows: ApplicationRow[]) {
  // A site without a number of its own is listed as "0", and some of its addresses lack coordinates.
  const usable = rows.filter(({ STREET_NUM, X, Y }) => /[1-9]/.test(STREET_NUM ?? "") && Number(X) && Number(Y));
  const onStreet = (row: ApplicationRow) => usable.filter(({ STREET_NAME }) => STREET_NAME === row.STREET_NAME).length;
  const [main = rows[0]] = usable.toSorted(
    (a, b) =>
      onStreet(b) - onStreet(a) ||
      (a.STREET_NAME ?? "").localeCompare(b.STREET_NAME ?? "") ||
      parseInt(a.STREET_NUM!) - parseInt(b.STREET_NUM!),
  );
  return main;
}

function toApplication(rows: ApplicationRow[]): Application | null {
  const row = mainAddress(rows);
  const stage = stageOfApplication(row.STATUS);
  const description = row.DESCRIPTION ?? "";
  const kind = kindOfApplication(description);
  const [x, y] = [Number(row.X), Number(row.Y)];
  if (!stage || !kind || !row.FOLDERRSN || !/[1-9]/.test(row.STREET_NUM ?? "") || !x || !y || (row.DATE_SUBMITTED ?? "") < SINCE) return null;
  return {
    project: {
      id: row.FOLDERRSN,
      kind,
      stage,
      address: fullAddress(addressLine(row)),
      floors: kind === "new_building" ? readFloors(description) : undefined,
      homes: readHomes(description),
      filedOn: day(row.DATE_SUBMITTED),
    },
    ward: row.WARD_NUMBER?.trim() ?? "",
    addresses: rows.map((each) => normalizeAddress(addressLine(each))),
    mentions: `${description} ${row.PARENT_FOLDER_NUMBER ?? ""}`,
    location: fromGrid(x, y),
    folder: folderOf(row["APPLICATION#"] ?? ""),
    sitePlan: isSitePlan(row),
  };
}

const NEXT_DOOR = 30;

/** Whether two records are about the same site: one names the other, or they share an address or a tower. */
function isSameSite(record: Candidate, application: Application) {
  if (record.mentions.includes(application.folder)) return true;
  if (record.ward !== application.ward) return false;
  if (record.addresses.some((address) => application.addresses.includes(address))) return true;
  const sameHeight = record.project.floors !== undefined && record.project.floors === application.project.floors;
  if (!sameHeight || !record.location || !application.location) return false;
  return distanceBetween(record.location, application.location) <= NEXT_DOOR;
}

/** The later record speaks for the site. The earlier one fills in what it leaves open. */
function fillIn({ project }: Candidate, earlier: Application) {
  project.floors ??= earlier.project.floors;
  project.homes ??= earlier.project.homes;
  project.filedOn = earliest([project.filedOn, earlier.project.filedOn]);
}

/**
 * One site goes through a rezoning, a site plan and a building permit. Only the
 * last of them stays, so nothing is counted twice.
 */
export function mergeSteps(permits: Candidate[], applications: Application[]): Candidate[] {
  const newestFirst = applications.toSorted(
    (a, b) => (b.project.filedOn ?? "").localeCompare(a.project.filedOn ?? "") || b.project.id.localeCompare(a.project.id),
  );
  const inOrder = [...newestFirst.filter(({ sitePlan }) => sitePlan), ...newestFirst.filter(({ sitePlan }) => !sitePlan)];
  const buildings = permits.filter(({ project }) => project.kind !== "demolition");
  const kept: Candidate[] = [];
  for (const application of inOrder) {
    const permitted = buildings.filter((record) => isSameSite(record, application));
    const later = [...permitted, ...kept.filter((record) => isSameSite(record, application))];
    if (later.length === 0) kept.push(application);
    // A plan for several buildings says nothing about each of them.
    if (later.length === 1) fillIn(later[0], application);
    // An approved plan still counts while the building permit is being checked.
    for (const { project } of permitted) {
      if (project.stage === "proposed") project.stage = application.project.stage;
    }
  }
  return [...permits, ...kept];
}

/* ---------- Places ---------- */

type AreaRow = { AREA_NAME: string; geometry: string };

const fetchBoundaries = async (resource: string): Promise<Boundary[]> =>
  (await fetchRecords<AreaRow>("toronto", resource, { fields: ["AREA_NAME", "geometry"] })).map((row) => ({
    name: row.AREA_NAME,
    shape: JSON.parse(row.geometry),
  }));

type AddressRow = { ADDRESS_POINT_ID: number; ADDRESS_FULL: string; geometry: string };

const BATCH = 1000;

async function findAddresses(column: "ADDRESS_POINT_ID" | "ADDRESS_FULL", values: (string | number)[]) {
  const batches = Array.from({ length: Math.ceil(values.length / BATCH) }, (_, i) => values.slice(i * BATCH, (i + 1) * BATCH));
  const rows: AddressRow[] = [];
  for (const batch of batches) {
    rows.push(...(await fetchRecords<AddressRow>("toronto", ADDRESS_POINTS, {
      fields: ["ADDRESS_POINT_ID", "ADDRESS_FULL", "geometry"],
      filters: { [column]: batch },
    })));
  }
  return rows;
}

const pointOf = ({ geometry }: AddressRow): LatLon => {
  const [lon, lat] = (JSON.parse(geometry) as { coordinates: [number, number] }).coordinates;
  return { lat, lon };
};

/** Permits carry no coordinates, only the id of an address. Split lots get new ids, so the address itself is tried next. */
async function locatePermits(permits: Candidate[]) {
  const ids = permits.flatMap(({ addressId }) => (addressId ? Number(addressId) : []));
  const byId = new Map((await findAddresses("ADDRESS_POINT_ID", ids)).map((row) => [String(row.ADDRESS_POINT_ID), row]));
  const lost = permits.flatMap(({ addressId, listedAs }) => (byId.has(addressId ?? "") || !listedAs ? [] : listedAs));
  const byLine = new Map((await findAddresses("ADDRESS_FULL", [...new Set(lost)])).map((row) => [row.ADDRESS_FULL, row]));
  for (const permit of permits) {
    const row = byId.get(permit.addressId ?? "");
    const found = row ?? byLine.get(permit.listedAs ?? "");
    if (found) permit.location = pointOf(found);
    // The address list knows the proper spelling: "McCowan", "O'Connor".
    if (row) permit.project.address = fullAddress(row.ADDRESS_FULL);
  }
}

/** Six digits are about 10 cm. */
const rounded = (degrees: number) => Number(degrees.toFixed(6));

/** Every new building, demolition and major conversion that is planned or has a permit. */
export async function downloadProjects(): Promise<StoredProject[]> {
  const [permitRows, applicationRows, neighbourhoods, formerCities] = await Promise.all([
    fetchPermits(),
    fetchApplications(),
    fetchBoundaries(NEIGHBOURHOODS),
    fetchBoundaries(FORMER_CITIES),
  ]);
  const permits = permitCandidates(permitRows);
  await locatePermits(permits);
  const applications = groupBy(applicationRows, (row) => row["APPLICATION#"] ?? "")
    .map(toApplication)
    .filter((application) => application !== null);

  const candidates = mergeSteps(permits, applications);
  const propertyIds = await fetchPropertyIds(candidates.map(({ project }) => project.id).filter((id) => /^\d+$/.test(id)));
  return candidates.flatMap(({ project, location }) => {
    const district = location && nameAt(formerCities, location);
    if (!location || !district) return [];
    const area = nameAt(neighbourhoods, location);
    const property = propertyIds.get(project.id);
    const id = property ? `${project.id}-${property}` : project.id;
    return [{ ...project, id, lat: rounded(location.lat), lon: rounded(location.lon), district: titleCase(district), area: area ? [area] : undefined }];
  });
}
