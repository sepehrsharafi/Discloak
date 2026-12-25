import type { Stage, StoredProject } from "../types";
import { centerOf, downloadLayer, quoted, recordPage } from "../united-kingdom/arcgis";
import { isRecent, toSite } from "../united-kingdom/council-projects";
import { toProjects, withoutRepeats } from "../united-kingdom/sites";
import { districtOf } from "./borders";

/** Planning applications since 2021, updated daily by Bristol City Council. */
export const APPLICATIONS = "https://maps2.bristol.gov.uk/server2/rest/services/ext/ll_environment_and_planning/MapServer/2";
const COLUMNS = ["REFVAL", "ADDRESS", "PROPOSAL", "STATUS", "DEC_DATE"] as const;

/** The end of a reference tells the form: "25/15513/F" is a full application. */
const FORMS: Record<string, string> = {
  F: "Full planning permission",
  FB: "Full planning permission",
  P: "Outline planning permission",
  PB: "Outline planning permission",
  M: "Approval of reserved matters",
  N: "Prior Approval: Demolition of building",
  ND: "Prior Approval: Demolition of building",
  COU: "Prior Approval: Change of use",
};

type Application = {
  REFVAL: string;
  ADDRESS: string | null;
  PROPOSAL: string | null;
  STATUS: string | null;
  DEC_DATE: number | null;
};

const YES =
  /^(?:granted|approve details of reserved matters|prior approval (?:given|not required)|deemed approval|development permitted)/i;
const WAITING = /^(?:pending|application received|appeal against non-determination|refer to the secretary)/i;

/** The council does not publish when works start, so no project gets beyond an approved plan. */
export function stageOf({ REFVAL, STATUS, DEC_DATE }: Pick<Application, "REFVAL" | "STATUS" | "DEC_DATE">, today: Date): Stage | null {
  if (YES.test(STATUS ?? "")) return isRecent(DEC_DATE, today) ? "plans_approved" : null;
  // Only the reference tells when it was filed: "25/…" is from 2025.
  const age = (today.getUTCFullYear() % 100) - Number(REFVAL.slice(0, 2));
  return WAITING.test(STATUS ?? "") && age < 3 ? "proposed" : null;
}

export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  recordPage(APPLICATIONS, `REFVAL=${quoted(id)}`, COLUMNS);

/** Every new building, whole demolition and big conversion that is planned or approved. */
export async function downloadProjects(): Promise<StoredProject[]> {
  const today = new Date();
  const isForm = Object.keys(FORMS).map((end) => `REFVAL LIKE '%/${end}'`).join(" OR ");
  const features = await downloadLayer<Application>(APPLICATIONS, { where: isForm, outFields: COLUMNS, shapes: true });
  const sites = features.map(({ attributes, geometry }) =>
    toSite({
      id: attributes.REFVAL,
      form: FORMS[attributes.REFVAL.split("/").at(-1) ?? ""],
      stage: stageOf(attributes, today),
      description: attributes.PROPOSAL,
      address: attributes.ADDRESS,
      point: centerOf(geometry),
    }),
  );
  return toProjects(withoutRepeats(sites.filter((site) => site !== null)), districtOf);
}
