import { describe, expect, it } from "vitest";
import type { Filing, Filings } from "./filings";
import { applicationStage, buildProjects } from "./projects";

const TODAY = "2026-12-25";
const site = { houseNumber: "12", street: "SMITH STREET", suburb: "SURRY HILLS", lat: -33.88512, lon: 151.21012, byHand: false };

const filing = (fields: Partial<Filing>): Filing => ({
  id: "PAN-1",
  status: "Determined",
  filedOn: "2025-01-10",
  cost: 20_000_000,
  types: ["Residential flat building"],
  sites: [site],
  homesRemoved: 0,
  exceptionAllowed: false,
  ...fields,
});

const projects = (filings: Partial<Filings>) =>
  buildProjects({ applications: [], complying: [], permits: [], completions: [], ...filings }, TODAY);

const application = filing({ decidedOn: "2025-06-01", homes: 40 });
const permit = filing({ id: "CFT-1", filedOn: "2025-08-20", decidedOn: "2025-09-01", floors: 8 });

describe("applicationStage", () => {
  it("does not take a decision for an approval", () => {
    expect(applicationStage({ status: "Determined", exceptionAllowed: false })).toBeNull();
    expect(applicationStage({ status: "Determined", exceptionAllowed: true })).toBe("plans_approved");
    expect(applicationStage({ status: "Deferred Commencement", exceptionAllowed: false })).toBe("plans_approved");
  });

  it("leaves out everything that is over", () => {
    for (const status of ["Withdrawn", "Rejected", "Cancelled", "Surrendered", "Operational consent declined"]) {
      expect(applicationStage({ status, exceptionAllowed: false })).toBeNull();
    }
    expect(applicationStage({ status: "Under Assessment", exceptionAllowed: false })).toBe("proposed");
  });
});

describe("buildProjects", () => {
  it("joins an application and its permit into one project", () => {
    expect(projects({ applications: [application], permits: [permit] })).toEqual([
      {
        id: "PAN-1", kind: "new_building", stage: "approved_to_build", address: "12 Smith Street", district: "Surry Hills", area: ["Surry Hills"],
        floors: 8, homes: 40, filedOn: "2025-01-10", permittedOn: "2025-09-01", lat: -33.88512, lon: 151.21012,
      },
    ]);
  });

  it("counts a permit for every plan whose address it names, and only once where there is no plan", () => {
    const next = { ...site, houseNumber: "20", lat: -33.886 };
    const plans = [application, filing({ id: "PAN-2", decidedOn: "2025-06-01", homes: 30, sites: [next] })];
    const shared = { ...permit, sites: [site, next] };
    const stages = (found: ReturnType<typeof projects>) => found.map(({ id, address, stage }) => [id, address, stage]);
    expect(stages(projects({ applications: plans, permits: [shared] }))).toEqual([
      ["PAN-1", "12 Smith Street", "approved_to_build"],
      ["PAN-2", "20 Smith Street", "approved_to_build"],
    ]);
    const waiting = plans.map((plan) => ({ ...plan, status: "Under Assessment", decidedOn: undefined }));
    expect(stages(projects({ applications: waiting, permits: [shared] }))).toEqual([["CFT-1", "12 Smith Street", "approved_to_build"]]);
  });

  it("leaves out a decided application that nothing followed", () => {
    expect(projects({ applications: [application] })).toEqual([]);
  });

  it("is done when the occupation certificate is there, whatever its status is called", () => {
    for (const status of ["Determined", "Pending Post OC", "Post OC completed"]) {
      const certificate = filing({ id: "CFT-2", status, decidedOn: "2026-11-01" });
      expect(projects({ applications: [application], permits: [permit], completions: [certificate] })).toEqual([]);
    }
    const shop = filing({ id: "CFT-3", decidedOn: "2026-11-01", types: ["Shop", "Alterations or additions to an existing building or structure"] });
    expect(projects({ permits: [permit], completions: [shop] })).toHaveLength(1);
  });

  it("gives up on old permits, sooner for a house than for a tower", () => {
    const old = { decidedOn: "2024-06-01", filedOn: "2024-05-01" };
    const house = filing({ id: "CDC-1", status: "Approved", types: ["Dwelling house"], homes: 1, ...old });
    expect(projects({ complying: [house] })).toEqual([]);
    expect(projects({ permits: [filing({ id: "CFT-1", ...old })] })).toHaveLength(1);
  });

  it("describes a tower by its own filing, not by a small change to it", () => {
    const change = filing({ id: "PAN-2", filedOn: "2025-07-01", decidedOn: "2025-08-01", cost: 300_000, homes: 3 });
    const [project] = projects({ applications: [application, change], permits: [permit] });
    expect(project.id).toBe("PAN-1");
  });

  it("recognizes an address that is written differently", () => {
    const wider = { ...permit, sites: [{ ...site, houseNumber: "12-14", lat: -33.8853 }] };
    const samePoint = { ...permit, sites: [{ ...site, houseNumber: "10-14" }] };
    expect(projects({ applications: [application], permits: [wider] })).toHaveLength(1);
    expect(projects({ applications: [application], permits: [samePoint] })).toHaveLength(1);
  });

  it("leaves out suburbs that only exist as a typing error", () => {
    const misspelled = { ...permit, id: "CFT-9", sites: [{ ...site, street: "HIGH STREET", suburb: "SURY HILLS", lat: -33.9, byHand: true }] };
    expect(projects({ permits: [permit, misspelled] })).toMatchObject([{ id: "CFT-1" }]);
  });

  it("does not believe a tower on a complying certificate", () => {
    const swapped = filing({ id: "CDC-3", status: "Approved", types: ["Multi-dwelling housing"], floors: 46, homes: 4, decidedOn: "2026-05-01" });
    expect(projects({ complying: [swapped] })[0].floors).toBeUndefined();
  });

  it("shows a demolition until something new has a permit", () => {
    const demolition = filing({
      id: "CDC-2", status: "Approved", types: ["Demolition"], cost: 24_000, homes: 0, homesRemoved: 1, decidedOn: "2026-10-01",
    });
    expect(projects({ complying: [demolition] })).toMatchObject([{ kind: "demolition", stage: "approved_to_build" }]);
    const later = { ...permit, decidedOn: "2026-11-01" };
    expect(projects({ complying: [demolition], permits: [later] })).toMatchObject([{ kind: "new_building" }]);
  });
});
