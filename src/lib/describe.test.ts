import { describe, expect, it } from "vitest";
import { stageOf } from "@/cities/new-york/projects";
import type { Project } from "@/cities/types";
import { splitArea } from "@/cities/new-york/areas";
import { isNormalWorkTime } from "./clock";
import { answerFor, finishRange, isRawRecord, stageLabel, yearsText } from "./describe";

const tower: Project = {
  id: "B1", city: "new-york", kind: "new_building", stage: "approved_to_build",
  address: "376 Schermerhorn Street", district: "Brooklyn", lat: 40.7, lon: -74,
  floors: 62, homes: 521, permittedOn: "2026-02-27", sourceUrl: "",
};
const today = "2026-12-24";

describe("stages", () => {
  it("follows the order of the rules", () => {
    expect(stageOf({ filing_status: "Filing Withdrawn", signoff_date: "2025-01-01" })).toBeNull();
    expect(stageOf({ filing_status: "CO Issued" })).toBe("finished");
    expect(stageOf({ filing_status: "OnHold-NoGoodCheck", first_permit_date: "2025-01-01" })).toBe("on_hold");
    expect(stageOf({ filing_status: "On Hold – Administrative Action" })).toBe("on_hold");
    expect(stageOf({ filing_status: "Permit Entire", first_permit_date: "2025-01-01" })).toBe("approved_to_build");
    expect(stageOf({ filing_status: "Approved" })).toBe("plans_approved");
    expect(stageOf({ filing_status: "Objections" })).toBe("proposed");
  });

  it("never calls a demolition approved to build", () => {
    expect(stageLabel({ ...tower, kind: "demolition" })).toBe("Approved to demolish");
  });

  it("does not mention permits where a city only publishes planning applications", () => {
    const approved: Project = { ...tower, stage: "plans_approved" };
    expect(stageLabel(approved)).toBe("Plans approved, no permit yet");
    expect(stageLabel({ ...approved, city: "london" })).toBe("Plans approved");
    expect(answerFor({ ...approved, city: "london", homes: 1 }, today)).toBe(
      "A new 62-floor building with 1 home. Its plans are approved.",
    );
  });
});

describe("finish range", () => {
  it("counts from the first permit, by number of homes", () => {
    expect(finishRange(tower, today)).toEqual({ from: "May 2028", to: "August 2029" });
  });

  it("says nothing without a permit, or once the range has passed", () => {
    expect(finishRange({ ...tower, stage: "proposed" }, today)).toBeNull();
    expect(finishRange({ ...tower, permittedOn: "2022-01-10" }, today)).toBeNull();
  });
});

it("answers the question in plain sentences", () => {
  expect(answerFor({ ...tower, stage: "proposed", homes: 1 }, today)).toBe(
    "A new 62-floor building with 1 home. It is proposed and not approved yet.",
  );
});

it("knows which record links open plain data", () => {
  expect(isRawRecord("https://opendata.vancouver.ca/api/explore/v2.1/catalog/datasets/x/records?select=y")).toBe(true);
  expect(isRawRecord("https://planningdata.london.gov.uk/api-guest/applications/_source/1")).toBe(true);
  expect(isRawRecord("https://data.calgary.ca/d/c2es-76ed/explore/query/SELECT")).toBe(false);
});

it("sums up the years of a filing", () => {
  expect(yearsText([{ year: 2021, paid: 1 }, { year: 2023, paid: 1 }])).toBe("2021 to 2023");
  expect(yearsText([{ year: 2022, paid: 1 }])).toBe("2022");
});

it("splits joined neighborhood names", () => {
  expect(splitArea("Downtown Brooklyn-DUMBO-Boerum Hill")).toEqual(["Downtown Brooklyn", "DUMBO", "Boerum Hill"]);
  expect(splitArea("Bedford-Stuyvesant (West)")).toEqual(["Bedford-Stuyvesant (West)"]);
});

it("knows when work needs special permission", () => {
  expect(isNormalWorkTime("2026-12-24T07:00:00")).toBe(true);
  expect(isNormalWorkTime("2026-12-24T18:00:00")).toBe(false);
  expect(isNormalWorkTime("2026-12-26T12:00:00")).toBe(false);
});

it("does not take approved zoning for approved plans", () => {
  const approved: Project = { ...tower, stage: "plans_approved", zoning: true, homes: undefined };
  expect(stageLabel(approved)).toBe("Zoning approved, no permit yet");
  expect(answerFor(approved, today)).toBe("A new 62-floor building. The city has approved its zoning, but it has no permit yet.");
});
