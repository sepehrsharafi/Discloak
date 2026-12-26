import { contains } from "@/lib/geo";
import { monthsAgo, roundedPoint } from "../records";
import type { ProjectKind, Stage, StoredProject } from "../types";
import { formatAddress, properCase } from "../australia/addresses";
import { sydney } from ".";
import { downloadFilings, type Filing, type Filings, type Site } from "./filings";
import { isForBuilding, isHouse, kindOf } from "./kinds";

// A project is pieced together from the filings at one address: an application,
// construction certificates and an occupation certificate. The state publishes
// them one by one, without a link between them.

/**
 * Months after which a permit without an occupation certificate is left out.
 * Three in ten permits never get one, and those buildings would stay on the map
 * for ever. Of the houses that do, 70% have it by then, and 95% of the rest.
 */
const STILL_BUILDING = { house: 24, larger: 48 };
/** Months without a decision after which a filing has been forgotten. */
const STILL_DECIDING = { application: 24, complying: 6 };
/** A demolition takes days, so a year after the permit it is done. */
const STILL_STANDING = 12;

const monthsBefore = (today: string, months: number) => monthsAgo(months, new Date(today));

const isUndecided = (status: string) =>
  /^(under assessment|additional information requested|on exhibition|pending court appeal)$/i.test(status);
/** Approved, with something left to settle before the approval counts. */
const isApprovedInPart = (status: string) =>
  /^(deferred commencement|operational consent (issued|requested|initiated))$/i.test(status);

/**
 * The state says that an application was decided, but not how. In a sample of 56
 * from one council, a third of those without any later filing had been refused.
 * So a decision only counts as an approval when something proves it: a permit,
 * or an exception to the planning rules that was allowed.
 */
export function applicationStage({ status, exceptionAllowed }: Pick<Filing, "status" | "exceptionAllowed">): Stage | null {
  if (isUndecided(status)) return "proposed";
  if (isApprovedInPart(status) || (status === "Determined" && exceptionAllowed)) return "plans_approved";
  return null;
}

/** Complying development certificates are for low, standard buildings, and combine an application and a permit. */
const isComplying = ({ id }: Pick<Filing, "id">) => id.startsWith("CDC-");

/** Unlike applications, these do say how they were decided. */
function complyingStage(status: string): Stage | null {
  if (status === "Approved") return "approved_to_build";
  return isUndecided(status) ? "proposed" : null;
}

type Building = Filing & { kind: ProjectKind };
type Address = Filings;

/** How one address can be recognized: "54" and "54-56" are the same site, and so is anything at the same point. */
const keysOf = ({ houseNumber, street, suburb, lat, lon }: Site) => [
  `${houseNumber.split("-")[0]} ${street} ${suburb}`.toUpperCase(),
  `${lat.toFixed(5)},${lon.toFixed(5)}`,
];

/** Certificates, which come after the plans. */
const isLaterStep = (source: keyof Filings) => source === "permits" || source === "completions";

/**
 * A certificate can name the addresses of several plans, and then counts for all
 * of them. The plans stay apart, because each of them is a building of its own.
 */
function groupByAddress(filings: Filings): Address[] {
  const known = new Map<string, Address>();
  for (const source of ["applications", "complying", "permits", "completions"] as const) {
    for (const filing of filings[source]) {
      const keys = filing.sites.flatMap(keysOf);
      const matches = [...new Set(keys.flatMap((key) => known.get(key) ?? []))];
      const [first = { applications: [], complying: [], permits: [], completions: [] }] = matches;
      for (const address of isLaterStep(source) && matches.length > 0 ? matches : [first]) address[source].push(filing);
      for (const key of keys) if (!known.has(key)) known.set(key, first);
    }
  }
  return [...new Set(known.values())];
}

const dateOf = ({ decidedOn, filedOn }: Filing) => decidedOn ?? filedOn;

/** Oldest first. */
const ofKind = (filings: Filing[], ...kinds: ProjectKind[]) =>
  filings
    .flatMap((filing): Building[] => {
      const kind = kindOf(filing);
      return kind && kinds.includes(kind) ? [{ ...filing, kind }] : [];
    })
    .sort((a, b) => dateOf(a).localeCompare(dateOf(b)));

/**
 * The filing that describes a building best: the newest, but not a small change
 * to the plans, which costs far less than the building itself.
 */
function mainFiling(filings: Building[]) {
  const whole = filings.filter(({ kind }) => kind === "new_building");
  const candidates = whole.length > 0 ? whole : filings;
  const mostExpensive = Math.max(...candidates.map(({ cost }) => cost));
  return candidates.findLast(({ cost }) => cost >= mostExpensive / 2);
}

/** As many as Crown Sydney, the tallest building in the city. */
const MOST_FLOORS = 75;
const MOST_FLOORS_IN_A_HOUSE = 4;
/** In Australian dollars. More floors for less money are typing errors. */
const COST_OF_A_FLOOR = 400_000;

function floorsOf(filing: Building) {
  const { floors = 0, cost } = filing;
  const most = isHouse(filing) || isComplying(filing) ? MOST_FLOORS_IN_A_HOUSE : MOST_FLOORS;
  return floors > 0 && floors <= most && (floors <= 3 || cost >= floors * COST_OF_A_FLOOR) ? floors : undefined;
}

function homesOf(filing: Building) {
  const { kind, homes = 0 } = filing;
  // On conversions "new homes" is often the number that was already there.
  if (kind !== "new_building" || homes === 0) return undefined;
  // One home in a hotel or a block of flats is a field someone had to fill in.
  return homes > 2 || isHouse(filing) ? homes : undefined;
}

/** What the lead filing leaves out is taken from the others about the same building. */
function toProject(lead: Building, stage: Stage, others: Building[] = []) {
  const { houseNumber, street, suburb, lat, lon } = lead.sites[0];
  const alike = [lead, ...others.filter(({ kind }) => kind === lead.kind)];
  const firstKnown = (read: (filing: Building) => number | undefined) => alike.map(read).find(Boolean);
  return {
    id: lead.id,
    kind: lead.kind,
    stage,
    address: formatAddress(houseNumber, street),
    district: properCase(suburb),
    // Suburbs are small here, so they are the neighborhoods as well.
    area: [properCase(suburb)],
    floors: firstKnown(floorsOf),
    homes: firstKnown(homesOf),
    ...roundedPoint(lat, lon),
  };
}

/** Permits for a building, by either of the two routes there are. */
const permitsAt = ({ complying, permits }: Address) =>
  ofKind(
    [
      ...complying.filter(({ status }) => status === "Approved"),
      ...permits.filter(({ status }) => status === "Determined"),
    ],
    "new_building",
    "conversion",
  );

/** Blocks of flats get a last inspection after the certificate, with a status of its own. */
const isIssued = (status: string) => /^(determined|pending post oc|post oc completed)$/i.test(status);

const isFinished = (permit: Building, { completions }: Address) =>
  completions.some(
    (certificate) =>
      isIssued(certificate.status) &&
      dateOf(certificate) >= dateOf(permit) &&
      (permit.kind === "conversion" || isForBuilding(certificate)),
  );

/** The building at an address that has a permit and no occupation certificate yet. */
function permittedBuilding(address: Address, today: string): StoredProject | null {
  const open = permitsAt(address).filter((permit) => !isFinished(permit, address));
  const latest = open.at(-1);
  if (!latest) return null;
  const patience = isHouse(latest) ? STILL_BUILDING.house : STILL_BUILDING.larger;
  if (dateOf(latest) < monthsBefore(today, patience)) return null;

  const applications = ofKind(address.applications, "new_building", "conversion").filter(
    ({ status, decidedOn }) =>
      (status === "Determined" || isApprovedInPart(status)) && decidedOn && decidedOn <= dateOf(latest),
  );
  const permit = mainFiling(open)!;
  const application = mainFiling(applications);
  // An application for one shop does not describe the tower it is in.
  const lead = application && !isComplying(permit) && application.cost >= permit.cost / 3 ? application : permit;
  const filedOn = lead === application || isComplying(lead) ? lead.filedOn : undefined;
  const first = open.find((other) => !filedOn || dateOf(other) >= filedOn) ?? latest;
  return { ...toProject(lead, "approved_to_build", open.toReversed()), filedOn, permittedOn: dateOf(first) };
}

/** The newest plan for an address where nothing is being built. */
function plannedBuilding(address: Address, today: string): StoredProject | null {
  const settled = [...permitsAt(address), ...address.completions.filter(isForBuilding)].map(dateOf);
  const isRecent = ({ filedOn }: Filing, months: number) => filedOn >= monthsBefore(today, months);
  const plans = [
    ...ofKind(address.applications, "new_building", "conversion").flatMap((filing) => {
      const stage = applicationStage(filing);
      return stage === null || (stage === "proposed" && !isRecent(filing, STILL_DECIDING.application))
        ? []
        : [{ filing, stage }];
    }),
    ...ofKind(address.complying, "new_building", "conversion")
      .filter((filing) => isUndecided(filing.status) && isRecent(filing, STILL_DECIDING.complying))
      .map((filing) => ({ filing, stage: "proposed" as const })),
  ];
  const [plan] = plans
    .filter(({ filing }) => settled.every((date) => date < filing.filedOn))
    .sort((a, b) => b.filing.filedOn.localeCompare(a.filing.filedOn));
  return plan ? { ...toProject(plan.filing, plan.stage), filedOn: plan.filing.filedOn } : null;
}

/** Taking down at least one home, or whatever a full application is about. */
function demolition(address: Address, building: StoredProject | null, today: string): StoredProject | null {
  const filings = [
    ...ofKind(address.applications, "demolition").map((filing) => ({ filing, stage: applicationStage(filing) })),
    ...ofKind(address.complying, "demolition")
      .filter(({ homesRemoved }) => homesRemoved > 0)
      .map((filing) => ({ filing, stage: complyingStage(filing.status) })),
  ];
  const found = filings.findLast(({ filing, stage }) => stage && dateOf(filing) >= monthsBefore(today, STILL_STANDING));
  if (!found?.stage) return null;
  const { filing, stage } = found;
  // A new building only gets going on a cleared site.
  if (building?.permittedOn && building.permittedOn > dateOf(filing)) return null;
  if (address.completions.some((certificate) => dateOf(certificate) > dateOf(filing))) return null;
  return {
    ...toProject(filing, stage),
    floors: undefined,
    filedOn: filing.filedOn,
    permittedOn: stage === "approved_to_build" ? filing.decidedOn : undefined,
  };
}

export function buildProjects(filings: Filings, today: string): StoredProject[] {
  const sites = Object.values(filings).flatMap((list: Filing[]) => list.flatMap((filing) => filing.sites));
  const suburbs = new Set(sites.filter(({ byHand }) => !byHand).map(({ suburb }) => properCase(suburb)));
  const projects = groupByAddress(filings)
    .flatMap((address) => {
      const building = permittedBuilding(address, today) ?? plannedBuilding(address, today);
      return [building, demolition(address, building, today)];
    })
    .filter((project) => project !== null)
    .filter((project) => contains(sydney.bounds, project) && suburbs.has(project.district));
  // One certificate can be all there is for several addresses.
  return [...Map.groupBy(projects, ({ kind, id }) => `${kind} ${id}`).values()].map(([project]) => project);
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const today = new Date().toISOString().slice(0, 10);
  const filings = await downloadFilings(monthsBefore(today, STILL_BUILDING.larger), monthsBefore(today, STILL_STANDING));
  return buildProjects(filings, today);
}

/** The state's own tracker, which finds a filing by its address. Single filings have no address on the web. */
export const projectSourceUrl = () => "https://www.planningportal.nsw.gov.au/map";
