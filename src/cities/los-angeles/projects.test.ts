import { describe, expect, it } from "vitest";
import { areaOf, basePermit, homesOf, kindOf, projectSourceUrl, siteAddress, stageOf, readPermit } from "./projects";

describe("stageOf", () => {
  const tooOld = "2024-12-25";

  it("follows the permit", () => {
    expect(stageOf({ status_desc: "Issued", issue_date: "2023-01-01" }, tooOld)).toBe("approved_to_build");
    expect(stageOf({ status_desc: "CofO Issued", issue_date: "2023-01-01", cofo_date: "2025-01-01" }, tooOld)).toBe("finished");
    expect(stageOf({ status_desc: "Ready to Issue", status_date: "2026-01-01" }, tooOld)).toBe("plans_approved");
    expect(stageOf({ status_desc: "Corrections Issued", status_date: "2026-01-01" }, tooOld)).toBe("proposed");
    expect(stageOf({ status_desc: "Permit Expired", issue_date: "2023-01-01" }, tooOld)).toBeNull();
  });

  it("drops an application nobody touched for two years", () => {
    expect(stageOf({ status_desc: "Quality Review Completed", status_date: "2022-02-01" }, tooOld)).toBeNull();
  });
});

describe("kindOf", () => {
  const added = { permit_type: "Bldg-New" };

  it("keeps homes and shops, not patios and trellises", () => {
    expect(kindOf({ ...added, use_desc: "Apartment" })).toBe("new_building");
    expect(kindOf({ ...added, use_desc: "Accessory Dwelling Unit" })).toBe("new_building");
    expect(kindOf({ ...added, use_desc: "Patio Cover" })).toBeNull();
    expect(kindOf({ ...added, work_desc: "Installation of (2) Trellis structures" })).toBeNull();
  });

  it("only counts conversions into several homes", () => {
    expect(kindOf({ permit_type: "Bldg-Alter/Repair", du_changed: "116" })).toBe("conversion");
    expect(kindOf({ permit_type: "Bldg-Alter/Repair", du_changed: "1" })).toBeNull();
  });
});

it("homesOf believes the added homes of an old building only when the text agrees", () => {
  const conversion = { permit_type: "Bldg-Alter/Repair", du_changed: "12" };
  expect(homesOf({ ...conversion, work_desc: "CONVERSION OF 3 UNIT BUILDING TO 15 UNIT BUILDING" })).toBeUndefined();
  expect(homesOf({ ...conversion, work_desc: "CONVERT OFFICE INTO 12 UNIT APARTMENT" })).toBe(12);
  expect(homesOf({ permit_type: "Bldg-New", du_changed: "2", adu_changed: "1" })).toBe(3);
});

it("siteAddress leaves the building only", () => {
  expect(siteAddress("1249-1249 1/2 N GOWER ST A")).toBe("1249 North Gower Street");
  expect(siteAddress("3151 3/4 S CURTS AVE")).toBe("3151 South Curts Avenue");
  expect(siteAddress("5021 W COLISEUM ST 1-800")).toBe("5021 West Coliseum Street");
  expect(siteAddress("6502 N SHIRLEY AVE #1 & 2")).toBe("6502 North Shirley Avenue");
  expect(siteAddress("10 S ST ANDREWS PL")).toBe("10 South St Andrews Place");
  expect(siteAddress("1522 N AVENUE 56")).toBe("1522 North Avenue 56");
});

it("areaOf gives neighborhoods back one by one", () => {
  expect(areaOf("Brentwood - Pacific Palisades")).toEqual(["Brentwood", "Pacific Palisades"]);
  expect(areaOf("Canoga Park-West Hills-Winnetka-Woodland Hill")?.at(-1)).toBe("Woodland Hills");
});

it("leaves out changes to plans, but not to a building under way", () => {
  const row = {
    permit_nbr: "22010-10001-04753", permit_type: "Bldg-New", status_desc: "PC in Progress", status_date: "2099-01-01",
    primary_address: "631 S VERMONT AVE", lat: "34.06", lon: "-118.29",
  };
  expect(basePermit(row.permit_nbr)).toBe("22010-10000-04753");
  expect(readPermit(row)).toBeNull();
  expect(readPermit({ ...row, issue_date: "2026-01-01" })?.project.stage).toBe("approved_to_build");
});

it("links to one record without its description", () => {
  expect(projectSourceUrl({ id: "22010-10000-04753" })).toContain("22010-10000-04753");
  expect(projectSourceUrl({ id: "22010-10000-04753" })).not.toContain("work_desc");
});
