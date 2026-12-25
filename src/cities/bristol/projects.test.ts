import { expect, test } from "vitest";
import { projectSourceUrl, stageOf } from "./projects";

const today = new Date("2026-12-24");
const day = (date: string) => Date.parse(date);

test.each<[string, Parameters<typeof stageOf>[0], ReturnType<typeof stageOf>]>([
  ["approved", { REFVAL: "25/15513/F", STATUS: "GRANTED subject to condition(s)", DEC_DATE: day("2026-03-03") }, "plans_approved"],
  ["demolition that needs no approval", { REFVAL: "25/10001/N", STATUS: "Prior Approval NOT REQUIRED", DEC_DATE: day("2025-03-03") }, "plans_approved"],
  ["approved so long ago that it may have lapsed", { REFVAL: "22/00001/F", STATUS: "GRANTED", DEC_DATE: day("2022-06-01") }, null],
  ["approved on an unknown day", { REFVAL: "21/01753/F", STATUS: "GRANTED", DEC_DATE: null }, null],
  ["waiting for a decision", { REFVAL: "26/11597/M", STATUS: "Pending Consideration", DEC_DATE: null }, "proposed"],
  ["waiting for years", { REFVAL: "22/00002/F", STATUS: "Pending Consideration", DEC_DATE: null }, null],
  ["refused", { REFVAL: "25/00003/F", STATUS: "Application REFUSED", DEC_DATE: day("2026-01-01") }, null],
  ["withdrawn", { REFVAL: "25/00004/F", STATUS: "Application Withdrawn", DEC_DATE: null }, null],
  ["refused prior approval", { REFVAL: "25/00005/COU", STATUS: "Prior Approval REFUSED", DEC_DATE: day("2026-01-01") }, null],
])("%s", (_, record, stage) => {
  expect(stageOf(record, today)).toBe(stage);
});

test("a project links to its own record", () => {
  const { searchParams } = new URL(projectSourceUrl({ id: "25/15513/F" }));
  expect(searchParams.get("where")).toBe("REFVAL='25/15513/F'");
});
