import { expect, it } from "vitest";
import { firmOf, summarize } from "./lobbying";

const report = (report_id: string, registrant_id: string, report_year: string) => ({ report_id, registrant_id, report_year });
const lobbyists = [
  { registrant_id: "A", registrant_full_name: "Bojo, Leah", registered_by_name: "Drenner Group" },
  { registrant_id: "B", registrant_full_name: "Anderson, David, J.", registered_by_name: "Drenner Group" },
  { registrant_id: "C", registrant_full_name: "Suttle, Richard, T." },
];

it("joins the lobbyists of one firm and does not guess the client", () => {
  const entries = summarize([report("R1", "A", "2024"), report("R2", "B", "2026"), report("R3", "C", "2025")], lobbyists, new Map(), () => "land use");
  expect(entries.map(({ firm, client, years }) => ({ firm, client, years: years.map(({ year }) => year) }))).toEqual([
    { firm: "Drenner Group", client: undefined, years: [2024, 2026] },
    { firm: "Lobbyists registered under their own names", client: undefined, years: [2025] },
  ]);
  expect(JSON.stringify(entries)).not.toMatch(/Suttle|Bojo|Anderson/);
});

it("names the client where a report has only one, unless it is a person", () => {
  const only = new Map([["R1", "STRATFORD ARMS LIMITED PARTNERSHIP"], ["R2", "JANE DOE"]]);
  const entries = summarize([report("R1", "A", "2018"), report("R2", "B", "2018")], lobbyists, only, () => "land use");
  expect(entries.map(({ client }) => client)).toEqual(["Stratford Arms Limited Partnership", undefined]);
});

it("firmOf never returns a person", () => {
  expect(firmOf({ registrant_id: "1", registrant_full_name: "Wright, Kelly A." })).toBeUndefined();
  expect(firmOf({ registrant_id: "1", registrant_full_name: "3 Point Partners" })).toBe("3 Point Partners");
  expect(firmOf(undefined)).toBeUndefined();
});
