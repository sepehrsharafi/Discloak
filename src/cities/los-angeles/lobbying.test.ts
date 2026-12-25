import { expect, it } from "vitest";
import { type PaymentRow, paidInQuarter, type ProjectRow, siteName, summarize } from "./lobbying";

const report = (id: number) => ({ url: `https://ethics.lacity.org/view?document_id=${id}` });
const pair = { lobbying_firm: "Elkins Kalt LLP", client_last_name: "Ned Pan, Inc." };
const payment = (quarter: string, id: number, amount_paid?: string): PaymentRow => ({
  ...pair, report_year: "2020", report_quarter: quarter, amount_paid, lobbying_firm_quarterly_report: report(id),
});
const project = (quarter: string, project_location: string, more: Partial<ProjectRow> = {}): ProjectRow => ({
  ...pair, report_year: "2020", report_quarter: quarter, project: "Mixed Use Project", project_location, city_agencies_lobbied: "City Council | Planning, City", ...more,
});

it("believes the last report of a quarter, and not the empty ones of single lobbyists", () => {
  expect(paidInQuarter([payment("2", 118702, "400.00"), payment("2", 119702, "233580.65"), payment("2", 119800)])).toBe(233580.65);
  expect(paidInQuarter([payment("1", 5, "5000.00"), payment("1", 5, "5000.00")])).toBe(5000);
  expect(paidInQuarter([payment("4", 5, "82725.00"), payment("4", 5, "11496.00")])).toBe(94221);
});

it("adds up the quarters in which this address was named", () => {
  const isHere = (location: string) => location.startsWith("1720");
  const matched = [project("2", "1720 N. Vine St."), project("3", "1720 N. Vine St.")];
  const all = [...matched, project("2", "1725 N. Argyle Ave, Los Angeles, CA 90028"), project("4", "99 Other St")];
  const [entry] = summarize(matched, all, [payment("1", 1, "290"), payment("2", 2, "46079"), payment("3", 3, "67443")], isHere);
  expect(entry).toMatchObject({
    client: "Ned Pan, Inc.", firm: "Elkins Kalt LLP", totalPaid: 113522, years: [{ year: 2020, paid: 113522 }], about: "real estate",
    sites: ["1725 N. Argyle Ave"], officesContacted: ["City Council", "City Planning"], matchedBy: "address",
  });
});

it("leaves out clients who are people, and does not name a lobbyist who is one", () => {
  const person = project("2", "1720 N. Vine St.", { client_first_name: "Aron", client_last_name: "Abecassis" });
  expect(summarize([person], [person], [], () => true)).toEqual([]);
  const alone = project("2", "1720 N. Vine St.", { lobbying_firm: "Matthew A Goulet" });
  const [entry] = summarize([alone], [alone], [], () => true);
  expect(entry.firm).toBe("an independent lobbyist");
  expect(JSON.stringify(entry)).not.toContain("Goulet");
});

it("siteName drops the city and entries that are no place", () => {
  expect(siteName("10201 W. Pico Blvd., Los Angeles, CA 90067")).toBe("10201 W. Pico Blvd.");
  expect(siteName("N/A")).toBe("");
});
