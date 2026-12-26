import { expect, it } from "vitest";
import { projectSourceUrl, stageOf, readPermit } from "./projects";

const row = {
  PERMIT_NUM: "2026-RESCON-0003136", CLASS: "New Building", ADDRESS: "2375 E Harvard AVE", DATE_RECEIVED: Date.UTC(2026, 8, 30), DATE_ISSUED: Date.UTC(2026, 11, 24),
  FINAL_DATE: null, CANCEL: null, DATE_CO_ISSUED: null, UNITS: "1", NEIGHBORHOOD: "University Park",
};
const spot = { x: -104.958571, y: 39.671333 };

it("reads a permit", () => {
  expect(readPermit(row, spot, "new_building")?.project).toMatchObject({
    address: "2375 East Harvard Avenue", homes: 1, area: ["University Park"], filedOn: "2026-09-30", permittedOn: "2026-12-24", lat: 39.671333,
  });
});

it("cleans up what is written behind the address", () => {
  expect(readPermit({ ...row, ADDRESS: "18274 E 58th Ave 8 Bldg" }, spot, "new_building")?.project.address).toBe("18274 East 58th Avenue");
  expect(readPermit({ ...row, ADDRESS: "2502 W 29th Ave 1/2 Duplex" }, spot, "new_building")?.project.address).toBe("2502 West 29th Avenue");
  expect(readPermit({ ...row, ADDRESS: "3955 W 38th 206" }, spot, "new_building")?.project.address).toBe("3955 West 38th");
  expect(readPermit({ ...row, ADDRESS: "2005 N York St Det Gar" }, spot, "new_building")).toBeNull();
  expect(readPermit({ ...row, ADDRESS: "1250 S Clarkson St Garage" }, spot, "new_building")).toBeNull();
});

it("takes old houses for finished, because their permits stay open", () => {
  expect(stageOf(row)).toBe("approved_to_build");
  expect(stageOf({ ...row, DATE_ISSUED: Date.UTC(2020, 0, 1) })).toBe("finished");
  expect(stageOf({ ...row, CANCEL: Date.UTC(2026, 0, 1) })).toBeNull();
});

it("links to the table a permit is in, without the contractor", () => {
  expect(projectSourceUrl({ id: "2026-RESCON-0003136" })).toContain("RESIDENTIALCONST");
  expect(projectSourceUrl({ id: "2026-COMMCON-0001074" })).toContain("COMMERCIALCONST");
  expect(projectSourceUrl({ id: "2026-DEMO-0000001" })).toContain("DEMOLITION");
  expect(projectSourceUrl({ id: "2026-DEMO-0000001" })).not.toContain("CONTRACTOR");
});
