import { expect, it } from "vitest";
import { departmentName, paidByYear, type PaymentRow, phrasesFor, summarize } from "./lobbying";

const payment = (more: Partial<PaymentRow>): PaymentRow => ({
  compensation_id: "1", client_name: "50 TO 1 LLC", lobbyist_id: "30441", period_start: "2024-04-01T00:00:00.000", created_date: "2024-07-01", compensation_amount: "17500", ...more,
});

it("counts a corrected payment once, and one shared by two lobbyists too", () => {
  const rows = [
    payment({}),
    payment({ compensation_id: "2", created_date: "2024-07-18", compensation_amount: "14000" }),
    payment({ compensation_id: "2", lobbyist_id: "30501", created_date: "2024-07-14", compensation_amount: "14000" }),
    payment({ compensation_id: "3", period_start: "2025-01-01T00:00:00.000", compensation_amount: "24000" }),
  ];
  expect([...paidByYear(rows)]).toEqual([[2024, 14000], [2025, 24000]]);
});

it("joins the ways one company signs, and says who worked for it", () => {
  const activity = (client_name: string, period_start: string) => ({
    client_name, period_start, lobbyist_id: "7", action_sought: "ZONING FOR 450 N. MORGAN ST AND 410 N. MORGAN ST", department: "CITY COUNCIL/ALDERPERSONS",
  });
  const names = ["STERLING BAY, LLC AND ITS AFFILIATES", "STERLING BAY, LLC"];
  const entries = summarize({
    activities: names.map((name, index) => activity(name, `202${index + 4}-01-01T00:00:00.000`)),
    payments: names.map((client_name, index) => payment({ compensation_id: String(index), client_name, lobbyist_id: "7", period_start: `202${index + 4}-01-01T00:00:00.000`, compensation_amount: "1000" })),
    employers: names.map((client_name, index) => ({ year: `202${index + 4}`, client_name, lobbyist_id: "7", employer_name: "DLA PIPER LLP (US)" })),
    address: "450 North Morgan Street",
    matchedBy: () => "address",
  });
  expect(entries).toHaveLength(1);
  expect(entries[0]).toMatchObject({ client: "Sterling Bay, LLC", firm: "DLA Piper LLP", totalPaid: 2000, about: "zoning", officesContacted: ["City Council"] });
});

it("does not name a lobbyist who works alone, nor a client who is a person", () => {
  const activity = { client_name: "440 MORGAN, LLC", lobbyist_id: "7", period_start: "2016-01-01T00:00:00.000" };
  const match = { payments: [], address: "440 North Morgan Street", matchedBy: () => "address" as const };
  const employers = [{ year: "2016", client_name: "440 MORGAN, LLC", lobbyist_id: "7", employer_name: "ROLANDO ACOSTA" }];
  const [entry] = summarize({ ...match, employers, activities: [activity] });
  expect(entry.firm).toBe("an independent lobbyist");
  expect(JSON.stringify(entry)).not.toMatch(/acosta/i);
  expect(summarize({ ...match, employers: [], activities: [{ ...activity, client_name: "MARTIN RONAN" }] })).toEqual([]);
});

it("does not look for banks that only hold the land", () => {
  expect(phrasesFor(["CHICAGO TITLE LAND TRUST COMPANY", "JANE DOE"], "HALSTED")).toEqual([]);
  expect(phrasesFor(["STERLING BAY LLC"], "HALSTED")).toEqual(["STERLING BAY"]);
});

it("writes departments the way people say them", () => {
  expect(departmentName("CITY COUNCIL/ALDERPERSONS")).toBe("City Council");
  expect(departmentName("MAYORS OFFICE")).toBe("Mayor's Office");
  expect(departmentName("PLANNING AND DEVELOPMENT")).toBe("Department of Planning and Development");
  expect(departmentName("DEPT OF HOUSING")).toBe("Department of Housing");
  expect(departmentName("ZONING BOARD OF APPEALS")).toBe("Zoning Board of Appeals");
});
