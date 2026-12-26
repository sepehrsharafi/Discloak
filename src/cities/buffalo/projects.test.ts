import { expect, it } from "vitest";
import { kindOf, plainWork, projectSourceUrl, readPermit } from "./projects";

const row = {
  apno: "GC26-1", aptype: "GC", issued: "2026-10-27T00:00:00.000", stname: "235 HARTWELL", units_added: "2", neighborhood: "Kensington-Bailey",
  descofwork: "<div>*** Digeplan ***&nbsp;</div><div>ERECT A 2-STORY FRAME 2-FAMILY DWELLING.</div>", latitude: "42.93", longitude: "-78.81",
};

it("reads a permit", () => {
  expect(readPermit(row)?.project).toMatchObject({ address: "235 Hartwell", floors: 2, homes: 2, permittedOn: "2026-10-27", area: ["Kensington-Bailey"] });
  expect(plainWork(row.descofwork)).toBe("ERECT A 2-STORY FRAME 2-FAMILY DWELLING.");
});

it("tells new buildings from conversions and small work", () => {
  expect(kindOf({ aptype: "GC", units_added: "22", descofwork: "Renovation to existing vacant commerical building into a mixed-use residential strucutre." })).toBe("conversion");
  expect(kindOf({ aptype: "GC", units_added: "0", descofwork: "CONSTRUCT A  303 SF CONCRETE BLOCK ADDITION" })).toBeNull();
  expect(kindOf({ aptype: "DEMOLITION", descofwork: "Demolish to grade existing 2-story frame 1-family dwelling and detached garage." })).toBe("demolition");
});

it("links without the applicant", () => {
  expect(projectSourceUrl({ id: row.apno })).not.toMatch(/applicant|descofwork/);
});
