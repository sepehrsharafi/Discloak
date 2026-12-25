import { findCity } from "@/cities";
import type { Lobbying, Project, ProjectKind, Stage } from "@/cities/types";
import { plural } from "./text";

export const kindLabels: Record<ProjectKind, string> = {
  new_building: "New building",
  demolition: "Demolition",
  conversion: "Major conversion",
};

const stageLabels: Record<Stage, string> = {
  proposed: "Proposed",
  plans_approved: "Plans approved, no permit yet",
  approved_to_build: "Approved to build",
  on_hold: "On hold",
  finished: "Finished",
};

const isPlanningOnly = (city: string) => findCity(city)?.planningOnly ?? false;

export function stageLabel({ city, kind, stage, zoning }: Pick<Project, "city" | "kind" | "stage" | "zoning">) {
  if (zoning && stage === "plans_approved") return "Zoning approved, no permit yet";
  if (kind === "demolition" && stage === "approved_to_build") return "Approved to demolish";
  if (stage === "plans_approved" && isPlanningOnly(city)) return "Plans approved";
  return stageLabels[stage];
}

/** Some cities have no page for a single record, only the data itself. */
export const isRawRecord = (url: string) => /\/api(?:-guest)?\//.test(url);

/** What the date of approval is called in this city. */
export const approvalLabel = (city: string) => (isPlanningOnly(city) ? "Planning approval" : "First permit");

/** Null when nothing can be said, or when the range has already passed. */
export function finishRange({ city, kind, stage, homes, permittedOn }: Project, asOf: string) {
  const ranges = findCity(city)?.finishMonths;
  if (!ranges || kind !== "new_building" || stage !== "approved_to_build" || !homes || !permittedOn) return null;
  const { months } = ranges.find((range) => homes <= range.upTo)!;
  const [from, to] = months.map((count) => {
    const date = new Date(`${permittedOn}T00:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() + count);
    return date;
  });
  if (to < new Date(asOf)) return null;
  return { from: monthAndYear(from), to: monthAndYear(to) };
}

const stageSentences: Record<Stage, string> = {
  proposed: "It is proposed and not approved yet.",
  plans_approved: "Its plans are approved, but it has no permit yet.",
  approved_to_build: "It is approved to build.",
  on_hold: "It is on hold.",
  finished: "It is finished.",
};

/** The answer to "What's being built here?" in one or two sentences. */
export function answerFor(project: Project, asOf: string) {
  const { city, floors, homes, stage, zoning } = project;
  const building = floors ? `A new ${floors}-floor building` : "A new building";
  const finish = finishRange(project, asOf);
  const stageSentence = () => {
    if (stage === "plans_approved" && zoning) return "The city has approved its zoning, but it has no permit yet.";
    return stage === "plans_approved" && isPlanningOnly(city) ? "Its plans are approved." : stageSentences[stage];
  };
  return [
    `${building}${homes ? ` with ${plural(homes, "home")}` : ""}.`,
    stageSentence(),
    finish && `Buildings this size usually finish between ${finish.from} and ${finish.to}.`,
  ]
    .filter(Boolean)
    .join(" ");
}

export function monthAndYear(date: Date | string) {
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(date));
}

export function fullDate(date: Date | string, timeZone = "UTC") {
  return new Intl.DateTimeFormat("en-US", { day: "numeric", month: "long", year: "numeric", timeZone }).format(
    new Date(date),
  );
}

export const homesText = (homes: number) => plural(homes, "home");

export const dollars = (amount: number) => `$${Math.round(amount).toLocaleString("en-US")}`;

/** "2021 to 2023", or just "2021". */
export function yearsText(years: Lobbying["years"]) {
  const all = years.map(({ year }) => year);
  const [first, last] = [Math.min(...all), Math.max(...all)];
  return first === last ? String(first) : `${first} to ${last}`;
}
