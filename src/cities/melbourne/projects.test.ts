import { describe, expect, it } from "vitest";
import { type Property, readAddress } from "./addresses";
import type { Development } from "./developments";
import { toPermit } from "./permits";
import { projectOfDevelopment, projectOfPermit, projectSourceUrl } from "./projects";
import { matchPermits, pointOf } from "./sites";

const TODAY = "2026-12-25";

const property = (line: string, id = "1", lat = -37.8042): Property => ({
  address: readAddress(line)!,
  id,
  point: { lat, lon: 144.9621 },
  size: 2_000,
});

const plan = (line: string, more: Partial<Development> = {}): Development => ({
  keys: ["X0015000"],
  stage: "plans_approved",
  address: readAddress(line)!,
  point: { lat: -37.8042, lon: 144.9621 },
  application: "TP-2023-85",
  amendment: "",
  since: 2024,
  floors: 20,
  forStudents: false,
  hotelRooms: 0,
  floorSpace: 0,
  sheds: 0,
  ...more,
});

const row = (more: object = {}) => ({
  council_ref: "BP-2025-817",
  issue_date: "2025-05-26",
  completed_by_date: "2028-05-25",
  address: "204-208 Queensberry Street, CARLTON VIC 3053",
  desc_of_works: "Construction of a new building",
  estimated_cost_of_works: 60_000_000,
  permit_certificate_type: "Building Permit",
  ...more,
});

const permit = (rows = [row()], ...spots: Property[]) => ({
  ...toPermit("BP-2025-817", rows, TODAY)!,
  spots: spots.length > 0 ? spots : [property("204-208 Queensberry Street, CARLTON VIC 3053")],
});

describe("toPermit", () => {
  it("is only finished when no newer stage was permitted", () => {
    const certificate = row({ permit_certificate_type: "Occupancy Permit", issue_date: "2026-08-01" });
    expect(permit([row(), certificate]).finishedOn).toBe("2026-08-01");
    const nextStage = row({ council_ref: "BP-2025-817/1", issue_date: "2026-09-01" });
    expect(permit([row(), certificate, nextStage]).finishedOn).toBeUndefined();
  });

  it("ignores dates in the future", () => {
    expect(permit([row({ issue_date: "2027-09-08" })]).issuedOn).toBeUndefined();
  });
});

describe("matchPermits", () => {
  const match = (one: ReturnType<typeof permit>, ...plans: Development[]) => [
    ...matchPermits([one], plans, TODAY).byDevelopment.keys(),
  ];

  it("gives a permit for student housing to the plan with students", () => {
    const homes = plan("65-159 Victoria Street MELBOURNE VIC 3000", { keys: ["X0018300"] });
    const students = plan("65-159 Victoria Street MELBOURNE VIC 3000", { keys: ["X0015202"], forStudents: true });
    const permitted = permit(
      [row({ desc_of_works: "New student accom building - Stage 1" })],
      property("65-159 Victoria Street, MELBOURNE VIC 3000"),
    );
    expect(match(permitted, homes, students)).toEqual([students]);
  });

  it("does not take a small job for the start of a tower", () => {
    expect(match(permit([row({ estimated_cost_of_works: 5_000_000 })]), plan("204-208 Queensberry Street CARLTON VIC 3053"))).toEqual([]);
  });

  it("finds a tower that is permitted on the street behind it", () => {
    const tower = plan("488 Drummond Street CARLTON VIC 3053", { stage: "approved_to_build" });
    const behind = permit([row()], property("15-35 Colgan Street, CARLTON VIC 3053"));
    expect(match(behind, tower)).toEqual([tower]);
    expect(match(behind, { ...tower, stage: "plans_approved" })).toEqual([]);
  });
});

describe("projects", () => {
  it("need a building permit to be approved to build", () => {
    const approved = plan("204-208 Queensberry Street CARLTON VIC 3053");
    expect(projectOfDevelopment(approved, [], undefined, undefined)).toMatchObject({ stage: "plans_approved", permittedOn: undefined });
    expect(projectOfDevelopment(approved, [permit()], undefined, undefined)).toMatchObject({
      stage: "approved_to_build",
      permittedOn: "2025-05-26",
      address: "204-208 Queensberry Street",
      district: "Carlton",
    });
  });

  it("leave out permits that ran out", () => {
    expect(projectOfPermit(permit([row({ completed_by_date: "2026-05-25" })]), TODAY)).toBeNull();
    expect(projectOfPermit(permit(), TODAY)).toMatchObject({ kind: "new_building", stage: "approved_to_build", lotId: "1" });
  });

  it("move to their own property when the list puts them far away", () => {
    const arden = property("189-197 Arden Street, NORTH MELBOURNE VIC 3051", "1", -37.8005);
    expect(pointOf({ lat: -37.8242, lon: 144.9286 }, arden)).toEqual(arden.point);
    expect(pointOf({ lat: -37.8006, lon: 144.9621 }, arden)).toEqual({ lat: -37.8006, lon: 144.9621 });
  });

  it("link to the city's own page", () => {
    expect(projectSourceUrl({ id: "X0014004+X0014005" })).toBe(
      "https://data.melbourne.vic.gov.au/explore/dataset/development-activity-monitor/table/?q=X0014004+OR+X0014005",
    );
    expect(projectSourceUrl({ id: "BP-2025-171" })).toBe(
      "https://data.melbourne.vic.gov.au/explore/dataset/building-permits/table/?q=%22BP-2025-171%22",
    );
  });
});
