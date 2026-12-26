import { expect, it } from "vitest";
import { lotIdOf, recordedLot } from "./open-data";
import { fromDevelopment, fromPermit, kindOfPermit, projectSourceUrl, stageOfDevelopment, yearIn } from "./projects";

const permit = {
  PERMIT_ID: "B2507757", PERMIT_SUBTYPE_NAME: "NEW BUILDING", APPLICATION_STATUS_NAME: "PERMIT ISSUED", FULL_ADDRESS: "4319 E ST SE 101, WASHINGTON, DC 20019",
  ISSUE_DATE: Date.UTC(2025, 1, 4), SSL: "5809    0147", DESC_OF_WORK: "New construction 5 story multi-family residential building providing 8 condo units.",
  MARADDRESSREPOSITORYID: 48200, NEIGHBORHOODCLUSTER: "Cluster 26", LATITUDE: 38.88, LONGITUDE: -76.94,
};
const known = { neighborhoods: new Map([["Cluster 26", ["Capitol Hill", "Lincoln Park"]]]), certificates: new Map<string, string>() };
const development = {
  PROJECTNAME: "The Lady Bird", PROJECTTYPE: "Residential", STATUS: "Pipeline", UNITS: 219, ESTDELIVERY: "2027", MAR_MATCHADDRESS: "4330 48TH STREET NW",
  MAR_ID: "269574", SSL: "1499    0802,1499    0803", LATITUDE: 38.94, LONGITUDE: -77.09, GLOBALID: "{7391A50D-9F4D}",
};

it("reads a permit", () => {
  expect(fromPermit(permit, 18, known)?.project).toMatchObject({
    id: "18-B2507757", address: "4319 E Street SE", floors: 5, homes: 8, lotId: "5809-0147", area: ["Capitol Hill", "Lincoln Park"], stage: "approved_to_build",
  });
});

it("knows a building is done from its certificate, unless that is for the one before", () => {
  const stage = (day: string) => fromPermit(permit, 18, { ...known, certificates: new Map([["48200", day]]) })?.project.stage;
  expect(stage("2026-06-01")).toBe("finished");
  expect(stage("2025-03-01")).toBe("approved_to_build");
});

it("leaves out changes to earlier permits and garages that come down", () => {
  expect(kindOfPermit({ PERMIT_SUBTYPE_NAME: "NEW BUILDING", DESC_OF_WORK: "PERMIT REVISION TO B2402300." })).toBeNull();
  expect(kindOfPermit({ PERMIT_SUBTYPE_NAME: "RAZE", DESC_OF_WORK: "Raze a single-story garage in the back yard" })).toBeNull();
  expect(kindOfPermit({ PERMIT_SUBTYPE_NAME: "RAZE", DESC_OF_WORK: "RAZE" })).toBe("demolition");
});

it("only shows large projects that are still to come", () => {
  expect(yearIn("Q1 26")).toBe(2026);
  expect(stageOfDevelopment(development, 2026)).toBe("proposed");
  expect(stageOfDevelopment({ STATUS: "Under Construction", ESTDELIVERY: "Q2 25" }, 2026)).toBeNull();
  expect(stageOfDevelopment({ STATUS: "Under Construction", ESTDELIVERY: null }, 2026)).toBeNull();
  expect(fromDevelopment(development, 2026)).toMatchObject({ keys: ["4330 48th Street NW, Washington", "spot 269574"], project: { homes: 219, lotId: "1499-0802" } });
  expect(fromDevelopment({ ...development, PROJECTNAME: "Arena Modernization" }, 2026)).toBeNull();
});

it("writes lot numbers so that they fit a web address, and back", () => {
  for (const lot of ["5809    0147", "0187S   0800"]) expect(recordedLot(lotIdOf(lot)!)).toBe(lot);
  expect(recordedLot("1' OR 1=1")).toBeUndefined();
});

it("links to records without names", () => {
  expect(projectSourceUrl({ id: "18-B2507757" })).toMatch(/DCRA\/MapServer\/18\/query/);
  expect(projectSourceUrl({ id: "18-B2507757" })).not.toMatch(/OWNER|APPLICANT/);
  expect(projectSourceUrl({ id: "7391A50D-9F4D" })).toContain("%7B7391A50D-9F4D%7D");
});
