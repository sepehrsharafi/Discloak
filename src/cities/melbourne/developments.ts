import { sumKnown } from "../records";
import type { LatLon, ProjectKind, Stage } from "../types";
import { readAddress, streetKey, type StreetAddress } from "./addresses";
import { datasets, fetchExport } from "./open-data";
import { distanceBetween } from "@/lib/geo";

/** Plans that came in before this year and still have no building permit are left out. */
const PLANNED_SINCE = 2020;

/** The tallest plan in the city has 102 floors. */
const MOST_FLOORS = 120;

type DevelopmentRow = {
  /** "X0014004". One per building, handed out in order. */
  development_key: string;
  status: string;
  year_completed: string | null;
  street_address: string;
  property_id: string | null;
  floors_above: number | null;
  resi_dwellings: number | null;
  student_accommodation_units: number | null;
  hotels_serviced_apartments: number | null;
  office_flr: number | null;
  retail_flr: number | null;
  industrial_flr: number | null;
  storage_flr: number | null;
  education_flr: number | null;
  hospital_flr: number | null;
  recreation_flr: number | null;
  community_flr: number | null;
  /** "TPM-2022-2/D" is the fourth amendment of TPM-2022-2. */
  town_planning_application: string | null;
  latitude: number;
  longitude: number;
};

const COLUMNS: (keyof DevelopmentRow)[] = [
  "development_key", "status", "year_completed", "street_address", "property_id", "floors_above", "resi_dwellings",
  "student_accommodation_units", "hotels_serviced_apartments", "office_flr", "retail_flr", "industrial_flr",
  "storage_flr", "education_flr", "hospital_flr", "recreation_flr", "community_flr", "town_planning_application",
  "latitude", "longitude",
];

const STAGES: Record<string, Stage> = {
  APPLIED: "proposed",
  APPROVED: "plans_approved",
  // The city has accepted how the site will be run. That is no proof that anyone is building.
  "UNDER CONSTRUCTION": "approved_to_build",
  COMPLETED: "finished",
};

/** All the buildings of one planning application that share an address and a stage. */
export type Development = {
  keys: string[];
  stage: Stage;
  address: StreetAddress;
  point: LatLon;
  propertyId?: string;
  /** Without the letter of an amendment. */
  application: string;
  amendment: string;
  /** When it entered the city's list, or a little earlier. */
  since: number;
  completedIn?: number;
  floors?: number;
  homes?: number;
  forStudents: boolean;
  hotelRooms: number;
  /** Square meters for people: offices, shops, schools and so on. */
  floorSpace: number;
  /** Square meters for machines and goods. */
  sheds: number;
};

const keyNumber = (key: string) => Number(key.replace(/\D/g, ""));

const add = (...values: (number | null)[]) => values.reduce<number>((sum, value) => sum + (value ?? 0), 0);

export function splitApplication(text: string | null) {
  const [application, amendment = ""] = (text ?? "").split(";")[0].trim().split("/");
  return { application, amendment };
}

/**
 * The list has no dates, but keys are handed out in order. So a plan is at
 * least as young as the newest application on the list before it.
 */
export function yearsOnList(rows: Pick<DevelopmentRow, "development_key" | "town_planning_application">[]) {
  const years = new Map<string, number>();
  let newest = 0;
  for (const row of rows.toSorted((a, b) => keyNumber(a.development_key) - keyNumber(b.development_key))) {
    const year = Number(row.town_planning_application?.match(/^[A-Z]+-(20\d{2})-/)?.[1] ?? 0);
    newest = Math.max(newest, year);
    years.set(row.development_key, newest);
  }
  return years;
}

function toDevelopment(rows: DevelopmentRow[], address: StreetAddress, since: number): Development {
  const [first] = rows;
  const total = (pick: (row: DevelopmentRow) => number) => rows.reduce((sum, row) => sum + pick(row), 0);
  const floors = Math.max(...rows.map((row) => row.floors_above ?? 0));
  return {
    keys: rows.map((row) => row.development_key),
    stage: STAGES[first.status],
    address,
    point: { lat: first.latitude, lon: first.longitude },
    propertyId: first.property_id ?? undefined,
    ...splitApplication(first.town_planning_application),
    since,
    completedIn: Number(first.year_completed?.slice(0, 4)) || undefined,
    floors: floors > 0 && floors <= MOST_FLOORS ? floors : undefined,
    homes: sumKnown(rows.map((row) => row.resi_dwellings || undefined)),
    forStudents: total((row) => row.student_accommodation_units ?? 0) > 0,
    hotelRooms: total((row) => row.hotels_serviced_apartments ?? 0),
    floorSpace: total((row) =>
      add(row.office_flr, row.retail_flr, row.education_flr, row.hospital_flr, row.recreation_flr, row.community_flr),
    ),
    sheds: total((row) => add(row.industrial_flr, row.storage_flr)),
  };
}

export function groupDevelopments(rows: DevelopmentRow[]): Development[] {
  const years = yearsOnList(rows);
  const groups = Map.groupBy(rows, (row) => {
    const address = readAddress(row.street_address);
    const { application } = splitApplication(row.town_planning_application);
    return address && STAGES[row.status]
      ? [row.status, row.year_completed, application, address.houseNumber, streetKey(address.street)].join("|")
      : null;
  });
  groups.delete(null);
  return [...groups.values()].map((group) =>
    toDevelopment(group, readAddress(group[0].street_address)!, Math.max(...group.map((row) => years.get(row.development_key)!))),
  );
}

const STAGE_ORDER: Stage[] = ["proposed", "plans_approved", "approved_to_build"];
/** Amendments sometimes move the address around the corner of the same site. */
const SAME_SITE = 60;

/**
 * The city lists an amendment next to the plan that it changes. Only one of
 * the two can be built, so the one that got furthest counts, then the newest.
 * Different letters under construction at once are different towers.
 */
export function withoutAmendments(developments: Development[]) {
  const rank = ({ stage, amendment }: Development) => `${STAGE_ORDER.indexOf(stage)}${amendment}`;
  return developments.filter(
    (plan) =>
      plan.stage === "approved_to_build" ||
      !developments.some(
        (other) =>
          other.application === plan.application &&
          other.amendment !== plan.amendment &&
          other.stage !== "finished" &&
          rank(other) > rank(plan) &&
          distanceBetween(other.point, plan.point) <= SAME_SITE,
      ),
  );
}

/**
 * A later application for the very same address, when it got at least as far.
 * A much smaller one only counts once it has a building permit. Before that it
 * may just as well be a pavilion next to the towers.
 */
export function replaces(later: Development, earlier: Development, isPermitted: boolean) {
  const sameSite =
    streetKey(later.address.street) === streetKey(earlier.address.street) &&
    later.address.houseNumber === earlier.address.houseNumber;
  return (
    sameSite &&
    earlier.stage !== "approved_to_build" &&
    earlier.stage !== "finished" &&
    later.stage !== "finished" &&
    later.application !== earlier.application &&
    later.since > earlier.since &&
    STAGE_ORDER.indexOf(later.stage) >= STAGE_ORDER.indexOf(earlier.stage) &&
    (isPermitted || (later.floors ?? 0) * 2 >= (earlier.floors ?? 0))
  );
}

export const isStale = ({ stage, since }: Development) => stage !== "approved_to_build" && since < PLANNED_SINCE;

/** Up to this height a new building rarely replaces one that is just as tall. */
const LOW_RISE = 10;
/** Smaller changes to a building are left out. */
const MAJOR = { floorSpace: 1_000, hotelRooms: 10 };
/** More space than this does not fit on top of an existing building. */
const MOST_ON_TOP = 5_000;

type Size = Pick<Development, "floors" | "homes" | "forStudents" | "hotelRooms" | "floorSpace" | "sheds">;

/**
 * The list does not say whether a plan is a new building. If the property has
 * an older building that is at least as tall, the plan is to change that one.
 * The same goes for shops and offices that end up one floor taller.
 * Null for small changes, and for sheds, where it could be either.
 */
export function kindOfDevelopment(
  { floors = 0, homes, forStudents, hotelRooms, floorSpace, sheds }: Size,
  existingFloors: number | undefined,
): ProjectKind | null {
  const staysAsTall = existingFloors !== undefined && floors <= LOW_RISE && floors <= existingFloors;
  const addsFloor =
    floors - 1 === existingFloors && !homes && !forStudents && sheds <= floorSpace && floorSpace < MOST_ON_TOP;
  if (!staysAsTall && !addsFloor) return floors > 0 ? "new_building" : null;
  if (sheds > floorSpace) return null;
  const isMajor = homes || forStudents || hotelRooms >= MAJOR.hotelRooms || floorSpace >= MAJOR.floorSpace;
  return isMajor ? "conversion" : null;
}

/** Every development the city follows: 10 homes, or 500 square meters of something else. */
export const downloadDevelopments = () =>
  fetchExport<DevelopmentRow>(datasets.developments, { select: COLUMNS.join(",") }).then(groupDevelopments);
