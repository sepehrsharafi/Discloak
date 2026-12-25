import type { Stage, StoredProject } from "../types";
import { downloadLayer, quoted, recordPage } from "../united-kingdom/arcgis";
import { dayOf, isRecent, toSite } from "../united-kingdom/council-projects";
import { toProjects, withoutRepeats } from "../united-kingdom/sites";
import { districtOf } from "./borders";

/** Planning applications of the last ten years, updated daily by Nottingham City Council. */
export const APPLICATIONS =
  "https://services.arcgis.com/yvqphKcf9bBSnjX1/arcgis/rest/services/Planning_Application_Points/FeatureServer/90";
/** The layer also holds the names of agents and the addresses of applicants. Those are never asked for. */
const COLUMNS = [
  "CaseReference", "ReceivedDate", "ApplicationType", "CaseText", "LocationText",
  "Status", "Decision", "DecisionDate", "AppealDecision", "AppealDecisionDate",
] as const;

/** The council's own codes for the forms that can lead to a building. */
const FORMS: Record<string, string> = {
  PFUL3: "Full planning permission",
  PMFUL3: "Full planning permission",
  POUT: "Outline planning permission",
  PRES4: "Approval of reserved matters",
  PADA: "Prior Approval: Demolition of building",
  PACPD: "Prior Approval: Change of use",
  PABPD: "Prior Approval: Change of use",
  PAUPD: "Prior Approval: New dwellinghouses",
  PAPCN: "Full planning permission",
};

type Application = {
  CaseReference: string;
  ReceivedDate: number | null;
  ApplicationType: string;
  CaseText: string | null;
  LocationText: string | null;
  Status: string | null;
  Decision: string | null;
  DecisionDate: number | null;
  AppealDecision: string | null;
  AppealDecisionDate: number | null;
  GeoX: number | null;
  GeoY: number | null;
};

type Progress = Pick<
  Application,
  "Status" | "Decision" | "ReceivedDate" | "DecisionDate" | "AppealDecision" | "AppealDecisionDate"
>;

/** The council does not publish when works start, so no project gets beyond an approved plan. */
export function stageOf(record: Progress, today: Date): Stage | null {
  const { Status, Decision, ReceivedDate, DecisionDate, AppealDecision, AppealDecisionDate } = record;
  if (AppealDecision === "Upheld") return isRecent(AppealDecisionDate ?? DecisionDate, today) ? "plans_approved" : null;
  if (Decision && /^(?:approve|prior granted|prior not required)$/i.test(Decision)) {
    return isRecent(DecisionDate ?? ReceivedDate, today) ? "plans_approved" : null;
  }
  return !Decision && Status === "Live" && isRecent(ReceivedDate, today) ? "proposed" : null;
}

export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  recordPage(APPLICATIONS, `CaseReference=${quoted(id)}`, COLUMNS);

/** Every new building, whole demolition and big conversion that is planned or approved. */
export async function downloadProjects(): Promise<StoredProject[]> {
  const today = new Date();
  const features = await downloadLayer<Application>(APPLICATIONS, {
    where: `ReceivedDate >= DATE '2020-01-01' AND ApplicationType IN (${Object.keys(FORMS).map(quoted).join(",")})`,
    outFields: [...COLUMNS, "GeoX", "GeoY"],
  });
  const sites = features.map(({ attributes }) => {
    const { GeoX: lon, GeoY: lat } = attributes;
    return toSite({
      id: attributes.CaseReference,
      form: FORMS[attributes.ApplicationType],
      stage: stageOf(attributes, today),
      description: attributes.CaseText,
      address: attributes.LocationText,
      point: lat && lon ? { lat, lon } : undefined,
      filedOn: dayOf(attributes.ReceivedDate),
    });
  });
  return toProjects(withoutRepeats(sites.filter((site) => site !== null)), districtOf);
}
