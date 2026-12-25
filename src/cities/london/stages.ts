import type { Stage } from "../types";

/** Dates as the datahub writes them, day first: "31/12/2025". */
export type Progress = {
  status?: string | null;
  decision?: string | null;
  appeal_decision?: string | null;
  decision_date?: string | null;
  valid_date?: string | null;
  lapsed_date?: string | null;
  actual_commencement_date?: string | null;
  actual_completion_date?: string | null;
};

const YEAR = 365 * 24 * 60 * 60 * 1000;
/** Undecided for longer than this, an application has almost always been given up. */
const PATIENCE = 3 * YEAR;
/** Boroughs report the start and the end of works once a year, and forget some of the ends. */
const LONGEST_BUILD = 5 * YEAR;

/** "31/12/2025" becomes "2025-12-31". Typing errors such as the year 0023 are dropped. */
export function isoDate(date: string | null | undefined) {
  const [, day, month, year] = date?.match(/^(\d{2})\/(\d{2})\/((?:19|20)\d{2})$/) ?? [];
  return year && `${year}-${month}-${day}`;
}

const age = (date: string | null | undefined, today: Date) => {
  const iso = isoDate(date);
  return iso ? today.getTime() - Date.parse(iso) : undefined;
};

/** Null when nothing will be built, or when it was finished long ago. */
export function stageOf(record: Progress, today: Date): Stage | null {
  const status = record.status?.trim().toLowerCase() ?? "";
  const decision = record.decision?.trim().toLowerCase() ?? "";
  const allowed = record.appeal_decision?.toLowerCase() === "allowed";
  const approved = allowed || /^(?:approved?|allowed|not required)$/.test(decision);
  const refused = !approved && /^(?:refused|ref|dismissed|withdrawn|wdn|wthdrw|declined to determine)$/.test(decision);

  const finished = age(record.actual_completion_date, today);
  if (finished !== undefined || status === "completed") return finished !== undefined && finished < YEAR ? "finished" : null;
  if (/refused|dismissed|withdrawn|lapsed|superseded|revoked|quashed|declin|invalid|insufficient/.test(status)) return null;

  const started = age(record.actual_commencement_date, today);
  if (status === "commenced" || (started !== undefined && started >= 0)) {
    // The borough says that work has begun. All we pass on is that it may.
    return refused || started === undefined || started > LONGEST_BUILD ? null : "approved_to_build";
  }

  if (/appeal (?:in progress|received)/.test(status)) return approved ? "plans_approved" : "proposed";
  if (refused) return null;
  // A committee can agree months before the permission is issued. Until then there is no date.
  const isWaiting = /^application (?:under consideration|received)|^called in|^referred to mayor/.test(status);
  const isIssued = approved && !(isWaiting && !record.decision_date);
  if (isIssued || /^(?:approved?|allowed|not required)$/.test(status)) {
    // Permission runs out, usually after three years, when nobody starts.
    const lapsed = age(record.lapsed_date, today);
    return lapsed !== undefined && lapsed > 0 ? null : "plans_approved";
  }
  if (!isWaiting) return null;
  const waiting = age(record.valid_date, today);
  return waiting !== undefined && waiting < PATIENCE ? "proposed" : null;
}
