import { expect, it } from "vitest";
import { lotIdOf } from "./owners";
import { fromDevelopment, fromPermit, isoDay, kindOfPermit, projectSourceUrl } from "./projects";

const permit = {
  permitnumber: "ERT1330379", worktype: "ERECT", permittypedescr: "Erect/New Construction", status: "Open", issued_date: "2026-12-02T17:45:49",
  expiration_date: null, occupancytype: "Multi", address: "174 Norfolk ST", city: "Dorchester", parcel_id: "902932002", property_id: "103192",
  comments: "erect a new 3 story building containing (7) townhouse units", y_latitude: "42.28", x_longitude: "-71.08",
};
const development = {
  project_street_number: "26", project_street_name: "Bartlett Station", project_street_suffix: "Drive", neighborhood: "Roxbury",
  project_status: "Board Approved", last_filed_date: "5/5/2026", last_board_approved_date: "5/14/2026", total_residential_units: "61",
  sam_ids: "459249,12", description: "a 4-story building", latitude: "42.32", longitude: "-71.08",
  website_url: "https://www.bostonplans.org/Projects/Development-Projects/Bartlett-Place-Building-C",
};

it("reads a permit, until people have moved in", () => {
  expect(fromPermit(permit)?.project).toMatchObject({
    address: "174 Norfolk Street", district: "Dorchester", floors: 3, homes: 7, lotId: "0902932002", stage: "approved_to_build",
  });
  expect(fromPermit(permit, "2026-12-20")?.project.stage).toBe("finished");
  expect(fromPermit(permit, "2020-01-01")?.project.stage).toBe("approved_to_build");
});

it("reads a project of the planning board and finds its page", () => {
  const project = fromDevelopment(development, "2021-12-25")!.project;
  expect(project).toMatchObject({ address: "26 Bartlett Station Drive", floors: 4, homes: 61, stage: "plans_approved", filedOn: "2026-05-05" });
  expect(projectSourceUrl(project)).toBe("https://www.bostonplans.org/projects/development-projects/bartlett-place-building-c");
  expect(fromDevelopment({ ...development, last_filed_date: "1/1/2015", last_board_approved_date: "2/1/2015" }, "2021-12-25")).toBeNull();
});

it("shares a key between the permit and the board's project", () => {
  expect(fromDevelopment({ ...development, sam_ids: "103192" }, "2021-12-25")?.keys).toContain(fromPermit(permit)?.keys[1]);
});

it("leaves out garages and sheds that come down", () => {
  expect(kindOfPermit({ worktype: "RAZE", comments: "Demolish existing detached 2 car garage." })).toBeNull();
  expect(kindOfPermit({ worktype: "RAZE", comments: "Demolish existing single family house and garage" })).toBe("demolition");
});

it("reads dates and parcel numbers", () => {
  expect(isoDay("5/4/2026")).toBe("2026-05-04");
  expect(isoDay("")).toBeUndefined();
  expect(lotIdOf("abc")).toBeUndefined();
});

it("links to a permit without the applicant", () => {
  expect(projectSourceUrl({ id: "ERT1330379" })).not.toMatch(/applicant|comments/);
});
