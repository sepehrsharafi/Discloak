import type { StoredProject } from "../types";
import { communes } from "../france/communes";
import { downloadPermitProjects } from "../france/permit-projects";
import { permitUrl } from "../france/sitadel";

/** Filings before this year are mostly finished or abandoned rather than ongoing. */
const FILED_SINCE = 2022;

export const downloadProjects = () => downloadPermitProjects(communes.marseille, FILED_SINCE);

export const projectSourceUrl = ({ id, kind, homes, permittedOn }: Pick<StoredProject, "id" | "kind" | "homes" | "permittedOn">) =>
  permitUrl(id, kind, Boolean(homes), permittedOn);
