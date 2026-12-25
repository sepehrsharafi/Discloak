import { expect, test } from "vitest";
import { projectSourceUrl, stageOf } from "./projects";

const today = new Date("2026-12-24");
const day = (date: string) => Date.parse(date);
const record = {
  Status: "Decided", Decision: "Approve", ReceivedDate: day("2025-01-01"), DecisionDate: day("2025-04-01"),
  AppealDecision: null, AppealDecisionDate: null,
};

test.each<[string, Partial<typeof record> | object, ReturnType<typeof stageOf>]>([
  ["approved", {}, "plans_approved"],
  ["demolition that needs no approval", { Status: null, Decision: "Prior Not Required" }, "plans_approved"],
  ["approved so long ago that it may have lapsed", { DecisionDate: day("2022-06-01") }, null],
  ["waiting for a decision", { Status: "Live", Decision: null, DecisionDate: null }, "proposed"],
  ["waiting for years", { Status: "Live", Decision: null, DecisionDate: null, ReceivedDate: day("2022-06-01") }, null],
  ["refused", { Decision: "Refuse" }, null],
  ["refused, then allowed on appeal", { Decision: "Refuse", AppealDecision: "Upheld", AppealDecisionDate: day("2026-01-01") }, "plans_approved"],
  ["withdrawn", { Status: "Withdrawn", Decision: "Withdrawn" }, null],
])("%s", (_, changes, stage) => {
  expect(stageOf({ ...record, ...changes }, today)).toBe(stage);
});

test("the public record never asks for names or home addresses", () => {
  const { searchParams } = new URL(projectSourceUrl({ id: "26/01793/PFUL3" }));
  expect(searchParams.get("where")).toBe("CaseReference='26/01793/PFUL3'");
  expect(searchParams.get("outFields")).not.toMatch(/Agent|AppAddress/);
});
