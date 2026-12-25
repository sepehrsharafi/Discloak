import type { LatLon, Stage } from "../types";
import { siteAddress } from "./addresses";
import { floorsInText, homesInText, plausibleFigures, workspaceInText } from "./figures";
import { kindOf, tidyDescription } from "./kinds";
import type { Site } from "./sites";

/**
 * Most councils publish a reference, an address, a description and a decision.
 * Floors and homes then come from the description alone.
 */
export type CouncilRecord = {
  id: string;
  /** The form in the words of the national Planning Portal, which `kindOf` knows. */
  form: string;
  stage: Stage | null;
  description: string | null;
  address: string | null;
  point: LatLon | undefined;
  filedOn?: string;
};

const YEAR = 365 * 24 * 60 * 60 * 1000;

/** Permission runs out after three years when nobody starts, and councils do not say who did. */
export const isRecent = (date: number | null | undefined, today: Date) =>
  date != null && today.getTime() - date < 3 * YEAR;

export const dayOf = (date: number | null | undefined) =>
  date == null ? undefined : new Date(date).toISOString().slice(0, 10);

export function toSite({ id, form, stage, description, address, point, filedOn }: CouncilRecord): Site | null {
  if (!stage || !point) return null;
  const text = tidyDescription(description ?? "");
  const inText = { floors: floorsInText(text), homes: homesInText(text) };
  const kind = kindOf({
    form,
    description: text,
    homes: inText.homes ?? 0,
    homesBefore: 0,
    floors: inText.floors ?? 0,
    workspace: workspaceInText(text) ?? 0,
  });
  const label = siteAddress({ site_name: address });
  if (!kind || !label) return null;

  const isNew = kind === "new_building";
  const figures = isNew
    ? plausibleFigures(inText.floors, inText.homes, inText.floors)
    : { homes: kind === "conversion" ? inText.homes : undefined };
  return { id, kind, stage, address: label, ...figures, filedOn, point, isPhase: form === "Approval of reserved matters" };
}
