import { expect, test } from "vitest";
import { isoDate, stageOf, type Progress } from "./stages";

const today = new Date("2026-12-24");

test.each<[string, Progress, ReturnType<typeof stageOf>]>([
  ["waiting for a decision", { status: "Application Under Consideration", valid_date: "01/03/2025" }, "proposed"],
  ["waiting for years", { status: "Application Under Consideration", valid_date: "01/03/2022" }, null],
  ["approved", { status: "Approved", decision: "Approved", lapsed_date: "01/06/2027" }, "plans_approved"],
  ["agreed by the committee, not issued yet", { status: "Application Under Consideration", decision: "Approved", valid_date: "01/03/2025" }, "proposed"],
  ["issued, with a status that lags behind", { status: "Application Under Consideration", decision: "Approved", decision_date: "01/03/2026" }, "plans_approved"],
  ["approved, but never started in time", { status: "Approved", decision: "Approved", lapsed_date: "01/06/2025" }, null],
  ["approved before the borough moved to a new system", { status: "Closed", decision: "Approved" }, "plans_approved"],
  ["started", { status: "Commenced", decision: "Approved", actual_commencement_date: "01/06/2025" }, "approved_to_build"],
  ["started long ago and never reported as finished", { status: "Commenced", actual_commencement_date: "01/06/2017" }, null],
  ["refused", { status: "Refused", decision: "Refused" }, null],
  ["refused, now before an inspector", { status: "Appeal in Progress", decision: "Refused" }, "proposed"],
  ["refused, then allowed on appeal", { status: "Allowed", decision: "Refused", appeal_decision: "Allowed" }, "plans_approved"],
  ["withdrawn", { status: "Withdrawn", decision: "Withdrawn" }, null],
  ["lapsed", { status: "Lapsed", decision: "Approved" }, null],
  ["finished this year", { status: "Completed", actual_completion_date: "01/06/2026" }, "finished"],
  ["finished two years ago", { status: "Completed", actual_completion_date: "01/06/2024" }, null],
  ["demolition that needs no approval", { status: "Not Required", decision: "Not Required" }, "plans_approved"],
])("%s", (_, record, stage) => {
  expect(stageOf(record, today)).toBe(stage);
});

test("dates come out in one form, typing errors do not", () => {
  expect(isoDate("31/12/2025")).toBe("2025-12-31");
  expect(isoDate("01/01/0023")).toBeUndefined();
  expect(isoDate(null)).toBeUndefined();
});
