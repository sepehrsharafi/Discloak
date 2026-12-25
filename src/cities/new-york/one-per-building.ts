import type { ProjectKind, Stage } from "../types";
import { normalizeStreet } from "./streets";

/** A filing, with what is needed to tell whether another one is about the same building. */
export type Filing = {
  kind: ProjectKind;
  stage: Stage;
  /** The city's own number for one building. */
  buildingId?: string;
  /** As recorded, so that "31-42 REAR" stays another building than "31-42". */
  houseNumber: string;
  street: string;
  floors?: number;
  homes?: number;
  floorsBefore?: number;
  homesBefore?: number;
  filedOn?: string;
};

const PROGRESS: Stage[] = ["on_hold", "proposed", "plans_approved", "approved_to_build", "finished"];
/** Row houses can share one building number. Anything taller is a single building, whichever door a filing names. */
const ROW_HOUSE_FLOORS = 6;

function groupBy<Item>(items: Item[], keyOf: (item: Item) => string) {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    const key = keyOf(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.values()];
}

const doorOf = ({ houseNumber, street }: Filing) =>
  `${houseNumber.toUpperCase().replace(/\s/g, "")} ${normalizeStreet(street)}`;

/** Splits filings with the same building number into those that are really about one building. */
function buildingsIn<Item extends Filing>(filings: Item[]) {
  const isTower = filings.some(({ kind, floors = 0 }) => kind === "conversion" && floors > ROW_HOUSE_FLOORS);
  return isTower ? [filings] : groupBy(filings, doorOf);
}

const newHomes = ({ kind, homes = 0, homesBefore = 0 }: Filing) => (kind === "conversion" ? Math.abs(homes - homesBefore) : 0);
const changesHeight = ({ kind, floors, floorsBefore }: Filing) => Number(kind === "conversion" && floors !== floorsBefore);

/** The filing that says most comes first: the one that changes an old building most, then the furthest along, then the newest. */
const byWeight = (a: Filing, b: Filing) =>
  newHomes(b) - newHomes(a) ||
  changesHeight(b) - changesHeight(a) ||
  PROGRESS.indexOf(b.stage) - PROGRESS.indexOf(a.stage) ||
  (b.filedOn ?? "").localeCompare(a.filedOn ?? "");

/** Every floor of an office tower can have its own filing. This keeps one per building and kind. */
export function onePerBuilding<Item extends Filing>(filings: Item[]): Item[] {
  const known = filings.filter((filing) => filing.buildingId);
  const buildings = groupBy(known, ({ kind, buildingId }) => `${kind} ${buildingId}`).flatMap(buildingsIn);
  return [...buildings.map((group) => group.sort(byWeight)[0]), ...filings.filter((filing) => !filing.buildingId)];
}
