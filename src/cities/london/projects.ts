import { distanceBetween } from "@/lib/geo";
import type { LatLon, StoredProject } from "../types";
import { siteAddress, type SiteFields } from "../united-kingdom/addresses";
import { agreedFloors, agreedHomes, floorsInText, homesInText, plausibleFigures } from "../united-kingdom/figures";
import { kindOf, tidyDescription } from "../united-kingdom/kinds";
import { lookUpPostcodes } from "../united-kingdom/postcodes";
import { toProjects, withoutRepeats, type Site } from "../united-kingdom/sites";
import { districtOf, insideLondon, pointOf, type Centroid } from "./borders";
import { downloadApplications, findApplications, recordUrl } from "./datahub";
import { isoDate, stageOf, type Progress } from "./stages";

const FIRST_YEAR = 2022;

const FORMS = [
  "Full planning permission",
  "Full planning & listed building consent",
  "Full planning & display of advertisements",
  "Full planning & demolition in a conservation area",
  "Demolition in a conservation area",
  "Outline planning permission: Some matters reserved",
  "Outline planning permission: All matters reserved",
  "Approval of reserved matters",
];
/** Changes that need no full application, only a check. */
const SHORT_FORMS = ["Prior Approval: Demolition of building", "Prior Approval: Change of use", "Prior Approval: New dwellinghouses"];
const DEAD = ["Refused", "REFUSED", "Withdrawn", "Dismissed", "Lapsed", "LAPSED", "Superseded"];

const UPRN_BATCH = 1000;
/** In meters. Even large sites lie closer to their postcode than this. */
const FAR_OFF = 1000;

const HOMES = "application_details.residential_details";
const WORKSPACE = "application_details.non_residential_details";
const COLUMNS = [
  "id", "lpa_name", "application_type_full", "description",
  "site_name", "site_number", "street_name", "postcode", "uprn", "centroid",
  "status", "decision", "appeal_decision", "valid_date", "decision_date", "appeal_decision_date", "lapsed_date",
  "actual_commencement_date", "actual_completion_date",
  "application_details.building_details.no_storeys",
  `${HOMES}.total_no_proposed_residential_units`,
  `${HOMES}.total_no_existing_residential_units`,
  `${WORKSPACE}.total_non_resi_gross_internal_floor_area_to_be_gained`,
] as const;

type Application = SiteFields &
  Progress & {
    id: string;
    lpa_name: string;
    application_type_full: string;
    description?: string | null;
    postcode?: string | null;
    uprn?: string | null;
    appeal_decision_date?: string | null;
    centroid?: Centroid | null;
    application_details?: {
      building_details?: { no_storeys?: number | null }[] | null;
      residential_details?: {
        total_no_proposed_residential_units?: number | null;
        total_no_existing_residential_units?: number | null;
      } | null;
      non_residential_details?: { total_non_resi_gross_internal_floor_area_to_be_gained?: number | null } | null;
    } | null;
  };

/** What the public sees of a record. No names, and nothing about the home itself. */
const PUBLIC_COLUMNS = [
  "lpa_name", "lpa_app_no", "application_type_full", "description", "site_name", "site_number", "street_name", "postcode",
  "status", "decision", "valid_date", "decision_date", "lapsed_date", "actual_commencement_date", "actual_completion_date",
];

/** Boroughs whose own page for an application can be opened with its reference alone. */
const COUNCIL_PAGES: Record<string, string> = {
  Barnet: "publicaccess.barnet.gov.uk",
  Bexley: "pa.bexley.gov.uk",
  Brent: "pa.brent.gov.uk",
  City_of_London: "www.planning2.cityoflondon.gov.uk",
  Croydon: "publicaccess3.croydon.gov.uk",
  Ealing: "pam.ealing.gov.uk",
  Enfield: "planningandbuildingcontrol.enfield.gov.uk",
  Greenwich: "planning.royalgreenwich.gov.uk",
  Kingston: "publicaccess.kingston.gov.uk",
  Lambeth: "planning.lambeth.gov.uk",
  Lewisham: "planning.lewisham.gov.uk",
  Newham: "pa.newham.gov.uk",
  Southwark: "planning.southwark.gov.uk",
  Sutton: "planningregister.sutton.gov.uk",
  Tower_Hamlets: "development.towerhamlets.gov.uk",
  Westminster: "idoxpa.westminster.gov.uk",
};

/** The council's page where it has a lasting address, otherwise the record in the datahub. */
export function projectSourceUrl({ id }: Pick<StoredProject, "id">) {
  // "Southwark-23_AP_3487" is application 23/AP/3487 in Southwark.
  const [, borough, reference] = id.match(/^([^-]+)-(.+)$/) ?? [];
  const council = COUNCIL_PAGES[borough];
  if (!council || reference.endsWith("_LLDC")) return recordUrl(id, PUBLIC_COLUMNS);
  return `https://${council}/online-applications/PLAN/${reference.replaceAll("_", "/")}`;
}

/** Before its location is known for certain. */
type Draft = Omit<Site, "point"> & { point?: LatLon; uprn?: string; postcode?: string };

function toDraft(row: Application, today: Date): Draft | null {
  const stage = stageOf(row, today);
  if (!stage) return null;

  const details = row.application_details;
  const homes = details?.residential_details?.total_no_proposed_residential_units ?? 0;
  const floors = Math.max(0, ...(details?.building_details ?? []).map(({ no_storeys }) => no_storeys ?? 0));
  const description = tidyDescription(row.description ?? "");
  const textFloors = floorsInText(description);
  const kind = kindOf({
    form: row.application_type_full,
    description,
    homes,
    homesBefore: details?.residential_details?.total_no_existing_residential_units ?? 0,
    floors: Math.max(floors, textFloors ?? 0),
    workspace: details?.non_residential_details?.total_non_resi_gross_internal_floor_area_to_be_gained ?? 0,
  });
  const address = siteAddress(row);
  if (!kind || !address) return null;

  const isNew = kind === "new_building";
  const figures = isNew
    ? plausibleFigures(agreedFloors(floors, textFloors), agreedHomes(homes, homesInText(description)), textFloors)
    : { homes: kind === "conversion" ? homes || undefined : undefined };
  return {
    id: row.id,
    kind,
    stage,
    address,
    ...figures,
    filedOn: isoDate(row.valid_date),
    // Before work may start, this would read as a permit that does not exist.
    permittedOn: stage === "approved_to_build" ? isoDate(row.appeal_decision_date) ?? isoDate(row.decision_date) : undefined,
    point: pointOf(row.centroid),
    uprn: row.uprn ?? undefined,
    postcode: (row.postcode || row.site_name)?.match(/\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b/i)?.[0],
    isPhase: row.application_type_full === "Approval of reserved matters",
  };
}

/** Other applications for the same property often do have a location. */
async function locateProperties(uprns: string[]) {
  const places = new Map<string, LatLon>();
  for (let i = 0; i < uprns.length; i += UPRN_BATCH) {
    const rows = await findApplications<Pick<Application, "uprn" | "centroid">>({
      query: {
        bool: {
          filter: [{ terms: { uprn: uprns.slice(i, i + UPRN_BATCH) } }, insideLondon],
        },
      },
      _source: ["uprn", "centroid"],
      size: 10_000,
    });
    for (const { uprn, centroid } of rows) {
      const point = pointOf(centroid);
      if (uprn && point) places.set(uprn, point);
    }
  }
  return places;
}

/** Fills in missing locations: from the same property, else from the postcode. */
async function locate(drafts: Draft[]): Promise<Site[]> {
  const known = (values: (string | undefined)[]) => [...new Set(values.filter((value) => value !== undefined))];
  const [properties, postcodes] = await Promise.all([
    locateProperties(known(drafts.filter(({ point }) => !point).map(({ uprn }) => uprn))),
    lookUpPostcodes(known(drafts.map(({ postcode }) => postcode))),
  ]);
  return drafts.flatMap((draft) => {
    const { latitude, longitude } = postcodes.get(draft.postcode ?? "") ?? {};
    const nearby = latitude && longitude ? { lat: latitude, lon: longitude } : undefined;
    const exact = draft.point ?? properties.get(draft.uprn ?? "");
    // A point this far from its own postcode belongs to another property.
    const point = exact && nearby && distanceBetween(exact, nearby) > FAR_OFF ? nearby : (exact ?? nearby);
    return point ? [{ ...draft, point }] : [];
  });
}

const isForm = {
  bool: {
    should: [
      { terms: { "application_type_full.raw": FORMS } },
      ...SHORT_FORMS.map((form) => ({ prefix: { "application_type_full.raw": form } })),
    ],
  },
};
const isDead = { terms: { "status.raw": DEAD } };

/** One request per year of filing keeps the download under a minute. */
async function downloadActive(today: Date) {
  const years = Array.from({ length: today.getUTCFullYear() - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i);
  const filed = (range: object) => ({ range: { valid_date: range } });
  const parts = await Promise.all([
    ...years.map((year) =>
      downloadApplications<Application>({
        _source: COLUMNS,
        query: {
          bool: { filter: [isForm, filed({ gte: `01/01/${year}`, lt: `01/01/${year + 1}` })], must_not: [isDead] },
        },
      }),
    ),
    // Older plans count when building has begun since.
    downloadApplications<Application>({
      _source: COLUMNS,
      query: {
        bool: {
          filter: [isForm, { range: { actual_commencement_date: { gte: `01/01/${FIRST_YEAR}` } } }],
          must_not: [isDead, filed({ gte: `01/01/${FIRST_YEAR}` })],
        },
      },
    }),
  ]);
  return parts.flat();
}

/** Every new building, whole demolition and big conversion that is planned or under way. */
export async function downloadProjects(): Promise<StoredProject[]> {
  const today = new Date();
  const rows = await downloadActive(today);
  const drafts = rows.map((row) => toDraft(row, today)).filter((draft) => draft !== null);
  return toProjects(withoutRepeats(await locate(drafts)), districtOf);
}
