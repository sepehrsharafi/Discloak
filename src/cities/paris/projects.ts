import type { Stage, StoredProject } from "../types";
import { communes } from "../france/communes";
import { downloadJson } from "../france/download";
import { downloadGazetteer } from "../france/gazetteer";
import { latestPerPlace, locate, type Filed } from "../france/permit-projects";
import { downloadPermits, isCurrent, likelyFloors, realDay, stageOf, type Permit } from "../france/sitadel";
import { floorsOf, homesOf, kindFromText, plainText } from "./descriptions";

const DATASET = "https://opendata.paris.fr/api/explore/v2.1/catalog/datasets/autorisations-durbanisme-h";
/** The same list as a table for people to read. */
const TABLE = "https://opendata.paris.fr/explore/embed/dataset/autorisations-durbanisme-h/table/";
const COLUMNS = [
  "numero_dossier", "type_dossier", "decision_autorite", "date_depot", "jour_decision", "mois_decision", "annee_decision",
  "numero_voirie_du_terrain", "adresse_du_terrain", "arrondissement", "description_travaux",
] as const;

/** Filings before this date are mostly finished or abandoned rather than ongoing. */
const FILED_SINCE = "2022-01-01";
/** Older ones still count when their plans changed in the last two years. */
const OLDEST_YEAR = 2017;
const DAY = 24 * 60 * 60 * 1000;
const RECENT_CHANGE = 730 * DAY;
/** The city has to decide within a year. After that, a filing without a decision is a forgotten one. */
const PENDING = 548 * DAY;
/** It may also postpone that decision, for up to two years. */
const POSTPONED = 730 * DAY;

export type Filing = Partial<Record<(typeof COLUMNS)[number], string | null>> & { numero_dossier: string };

/** "PC 075 119 21 V0049 M01" is the first change to "PC 075 119 21 V0049", and "T01" passes it on to somebody else. */
export function splitNumber(number: string) {
  const [, type, permit, change] = number.match(/^(PC|PD|DP) ?(\d{3} \d{3} \d{2} [A-Z]\d{4})(?: ([MT]\d+))?$/) ?? [];
  return type ? { type: type as "PC" | "PD" | "DP", id: type + permit.replaceAll(" ", ""), change } : null;
}

const APPROVED = /^Favorable/;
/** Empty cells come as the word "None". */
const cell = (value?: string | null) => (value && value !== "None" ? value : undefined);

/** The stage by the city's own decision, or null for everything refused, withdrawn, lapsed or forgotten. */
export function stageOfFiling({ decision_autorite, date_depot }: Pick<Filing, "decision_autorite" | "date_depot">, now = Date.now()): Stage | null {
  const decision = cell(decision_autorite);
  const age = now - Date.parse(date_depot ?? "");
  if (!decision) return age <= PENDING ? "proposed" : null;
  if (decision === "Sursis à statuer") return age <= PENDING + POSTPONED ? "on_hold" : null;
  return APPROVED.test(decision) ? "approved_to_build" : null;
}

/** The register knows about finished works, the city about refusals and withdrawals. */
export function combinedStage(filing: Filing, permit: Permit | undefined, now = Date.now()) {
  const decided = cell(filing.decision_autorite) !== undefined;
  const stage = stageOfFiling(filing, now);
  if (permit && (!decided || stage === "approved_to_build")) return stageOf(permit, now);
  const isOver = stage === "approved_to_build" && !isCurrent(datesOf(filing), now);
  return isOver ? null : stage;
}

const MONTHS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];

/** The day of a decision comes in three cells, with the month in words. */
export function decisionDay({ jour_decision, mois_decision, annee_decision }: Filing) {
  const month = MONTHS.indexOf(plainText(cell(mois_decision) ?? "")) + 1;
  const [year, day] = [Number(annee_decision), Number(jour_decision)];
  return realDay([year, month, day].map((part) => String(part).padStart(2, "0")).join("-"));
}

/** What the city's own list says about a permit that is not in the national register yet. */
const datesOf = (filing: Filing) => ({
  id: splitNumber(filing.numero_dossier)?.id ?? "",
  filedOn: cell(filing.date_depot),
  permittedOn: decisionDay(filing),
  homes: homesOf(plainText(filing.description_travaux ?? "")),
});

async function fetchFilings(where: string) {
  return downloadJson<Filing[]>(`${DATASET}/exports/json?${new URLSearchParams({ select: COLUMNS.join(","), where })}`);
}

/** Filings with the changes made to them, by number. */
export function groupFilings(filings: Filing[]) {
  const groups = new Map<string, { type: "PC" | "PD" | "DP"; first?: Filing; changes: Filing[] }>();
  for (const filing of filings) {
    const number = splitNumber(filing.numero_dossier);
    if (!number) continue;
    const group = groups.get(number.id) ?? { type: number.type, changes: [] };
    groups.set(number.id, group);
    if (number.change) group.changes.push(filing);
    else group.first = filing;
  }
  return groups;
}

export function isOngoing(first: Filing, changes: Filing[], now = Date.now()) {
  if ((first.date_depot ?? "") >= FILED_SINCE) return true;
  return changes.some(
    (change) => APPROVED.test(change.decision_autorite ?? "") && now - Date.parse(change.date_depot ?? "") <= RECENT_CHANGE,
  );
}

/** Planned and approved works in Paris: the city's daily list, completed with the national register. */
export async function downloadProjects(): Promise<StoredProject[]> {
  const [permitFilings, declarations, permits, gazetteer] = await Promise.all([
    fetchFilings(`type_dossier in ("Permis de construire", "Permis de démolir") and annee_depot >= date'${OLDEST_YEAR}'`),
    // Changing the use of a building without touching its front only takes a declaration.
    fetchFilings(`type_dossier = "Déclarations préalables" and annee_depot >= date'${FILED_SINCE.slice(0, 4)}' and description_travaux like "destination"`),
    downloadPermits(communes.paris, OLDEST_YEAR),
    downloadGazetteer(communes.paris),
  ]);

  const filed = [...groupFilings([...permitFilings, ...declarations])].flatMap(([id, { type, first, changes }]): Filed[] => {
    if (!first || !isOngoing(first, changes)) return [];
    const permit = permits.get(id);
    const stage = combinedStage(first, permit);
    const text = plainText(first.description_travaux ?? "");
    const kind = kindFromText(type, text, permit);
    if (!stage || !kind) return [];
    const location = locate(gazetteer, {
      district: id.slice(3, 8),
      houseNumber: cell(first.numero_voirie_du_terrain) ?? "",
      street: cell(first.adresse_du_terrain) ?? "",
      section: permit?.section ?? "",
      lot: permit?.lot ?? "",
    });
    if (!location) return [];
    const homes = kind === "demolition" ? undefined : (permit?.homes ?? homesOf(text));
    // In the register, "R+10" often became 10 floors, so for a new building the city's own words go first.
    const counts = kind === "new_building" ? [floorsOf(text), permit?.floors] : [permit?.floors, floorsOf(text)];
    const floors = kind === "demolition" ? undefined : likelyFloors(counts[0] ?? counts[1], homes);
    const permittedOn = stage === "proposed" || stage === "on_hold" ? undefined : (decisionDay(first) ?? permit?.permittedOn);
    const project = { id, kind, stage, ...location, floors, homes, filedOn: realDay(cell(first.date_depot)), permittedOn };
    // New blocks share the address of the old site, so only their size tells them apart.
    return [{ project, detail: kind === "new_building" ? `${floors} ${homes}` : "" }];
  });
  return latestPerPlace(filed);
}

/**
 * Public link to the city's record. Only the first filing: when a permit is
 * passed on, the description of that later filing can name the new holder.
 */
export function projectSourceUrl({ id }: Pick<StoredProject, "id">) {
  const number = id.replace(/^(..)(\d{3})(\d{3})(\d{2})/, "$1 $2 $3 $4 ");
  return `${TABLE}?${new URLSearchParams({ q: `#exact(numero_dossier,"${number}")` })}`;
}
