import { earliest, groupBySharedKeys, largest, monthsAgo, roundedPoint } from "../records";
import type { ProjectKind, Stage, StoredProject } from "../types";

/** One record about a site. A site often has several: for the plans, the foundation and the building. */
export type Filing = {
  project: StoredProject;
  /** Whatever tells that two records are about the same site: an address, a lot, a permit number. */
  keys: string[];
};

type Known = Omit<StoredProject, "kind" | "stage" | "address" | "lat" | "lon"> & {
  kind: ProjectKind | null;
  stage: Stage | null;
  address: string | null | undefined;
  spot: { lat?: number | null; lon?: number | null } | undefined;
  /** The one name the city has for this part of town. */
  neighborhood?: string | null;
  /** Whatever else tells which site it is about. Its address always does. */
  keys?: string[];
};

/** What a record says, as a filing. Null when it is not about a building, or nobody knows where that is. */
export function toFiling({ kind, stage, address, district, spot, neighborhood, keys = [], floors, homes, ...rest }: Known): Filing | null {
  if (!kind || !stage || !address || !spot?.lat || !spot.lon) return null;
  // What is torn down has no floors or homes to come.
  const size = kind === "demolition" ? {} : { floors, homes };
  const area = neighborhood ? { area: [neighborhood] } : {};
  const project = { ...rest, kind, stage, address, district, ...size, ...area, ...roundedPoint(spot.lat, spot.lon) };
  // The same address can exist in two parts of a city.
  return { keys: [`${address}, ${district}`, ...keys], project };
}

const FURTHEST_FIRST: Stage[] = ["approved_to_build", "plans_approved", "proposed", "on_hold"];
/** Demolition permits often stay open in the records long after the building is gone. */
const MONTHS_DEMOLITION_SHOWN = 24;

/** More homes than this per floor are spread over several buildings, and one height says nothing about those. */
const MOST_HOMES_PER_FLOOR = 100;

const isSettled = ({ stage }: StoredProject) => stage === "approved_to_build" || stage === "finished";

/** What is still to come on one site, or null when all of it is history. */
export function stillToCome(filings: StoredProject[], today = new Date()): StoredProject | null {
  const lastSettled = filings.filter(isSettled).map(({ permittedOn, filedOn = "" }) => permittedOn ?? filedOn).sort().at(-1);
  const open = filings.filter(
    (filing) =>
      filing.stage !== "finished" &&
      // Plans that led to a permit are history. Newer ones are the next project here.
      (isSettled(filing) || lastSettled === undefined || (filing.filedOn ?? "") > lastSettled),
  );
  const [main] = open.toSorted(
    (a, b) => FURTHEST_FIRST.indexOf(a.stage) - FURTHEST_FIRST.indexOf(b.stage) || (b.homes ?? 0) - (a.homes ?? 0),
  );
  if (!main) return null;
  // The same homes can be on several permits, so they are never added up.
  const same = open.filter(({ stage }) => stage === main.stage);
  const floors = largest(same.map((filing) => filing.floors));
  const homes = largest(same.map((filing) => filing.homes));
  const project = {
    ...main,
    floors: floors && homes && homes > floors * MOST_HOMES_PER_FLOOR ? undefined : floors,
    homes,
    filedOn: earliest(filings.filter(({ stage }) => stage !== "finished").map(({ filedOn }) => filedOn)),
    permittedOn: earliest(same.map(({ permittedOn }) => permittedOn)),
  };
  // Plans that were changed later say nothing about when it all began.
  if (project.permittedOn && project.filedOn && project.filedOn > project.permittedOn) project.filedOn = undefined;
  const since = project.permittedOn ?? project.filedOn ?? "";
  return project.kind === "demolition" && since < monthsAgo(MONTHS_DEMOLITION_SHOWN, today) ? null : project;
}

/** Everything filed for one site and kind of work becomes one project. */
export const onePerSite = (filings: Filing[]) =>
  groupBySharedKeys(filings, ({ project, keys }) => keys.map((key) => `${project.kind} ${key}`)).flatMap(
    (group) => stillToCome(group.map(({ project }) => project)) ?? [],
  );
