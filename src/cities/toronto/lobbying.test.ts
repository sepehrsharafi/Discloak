import { describe, expect, test } from "vitest";
import { coversAddress, summarize } from "./lobbying";
import {
  commonGivenNames, findSites, firmName, isRecent, officeName, organizationName, readRegistration, type Registration, topicsOf,
} from "./registry";

describe("addresses in the registry", () => {
  test.each([
    ["Development at 77 and 83 Mutual Street, Toronto", ["77 Mutual Street", "83 Mutual Street"]],
    ["2400 - 2440 Dundas Street West", ["2400-2440 Dundas Street West"]],
    ["39 connaught ave", ["39 Connaught Avenue"]],
    ["To permit a mixed use development at 1197 The Queensway.", ["1197 The Queensway"]],
    ["Rezoning of 5 Forest Hill Road", ["5 Forest Hill Road"]],
    ["Meeting on April 10, 2018 about 25 King St. W.", ["25 King Street West"]],
    ["Excess Soil Management (i.e., O.Reg. 406/19)", []],
  ])("%s", (text, sites) => expect(findSites(text)).toEqual(sites));

  test("a row of numbers covers one side of the street", () => {
    expect(coversAddress("2400-2440 Dundas Street West", "2410 Dundas St W")).toBe(true);
    expect(coversAddress("2400-2440 Dundas Street West", "2411 Dundas Street West")).toBe(false);
    expect(coversAddress("2400-2440 Dundas Street West", "2410 Dundas Street East")).toBe(false);
    expect(coversAddress("1376 Queen Street West", "376 Queen Street West")).toBe(false);
  });
});

describe("leaving people out", () => {
  test("a client counts only when it is clearly an organization", () => {
    expect(organizationName("Example Homes Ltd. c/o Jane Doe")).toBe("Example Homes Ltd");
    expect(organizationName("Example Holdings Inc. / Jane Doe")).toBe("Example Holdings Inc");
    expect(organizationName("Menkes")).toBe("Menkes");
    expect(organizationName("Jane Doe")).toBeNull();
    expect(organizationName("Dr. Jane Doe")).toBeNull();
    expect(organizationName("The Doe Family Trust")).toBeNull();
  });

  test("a firm named after its own lobbyist is not named", () => {
    expect(firmName("Jane Doe", ["Jane Doe"])).toBe("an independent lobbyist");
    expect(firmName("Jane Doe Inc.", ["Jane Doe"])).toBe("Jane Doe Inc");
    expect(firmName("Aird & Berlis LLP", ["Jane Doe"])).toBe("Aird & Berlis LLP");
  });

  test("a person registered under another name is not named either", () => {
    const givenNames = new Set(["JANE", "PETE"]);
    for (const name of [
      "Jane Doe", "Zelda Doe", "Pete Doe Consulting", "Jane Q. Doe, Architect", "J.Q. Doe & Associates", "J Doe Property", "DOE, Municipal Advisor",
    ]) {
      expect(firmName(name, ["Alexandra Roe"], givenNames)).toBe("an independent lobbyist");
    }
    for (const name of ["Doe Planning Group", "Doe & Roe LLP", "Pete Consulting", "DoeStrategy", "H&R Associates"]) {
      expect(firmName(name, ["Alexandra Roe"], givenNames)).toBe(name);
    }
  });

  test("a client named after a person needs more than a business word", () => {
    const givenNames = new Set(["JANE"]);
    expect(organizationName("jane doe holding", [], givenNames)).toBeNull();
    expect(organizationName("Doe Homes", ["Jane Doe Homes"])).toBeNull();
    expect(organizationName("Jane Doe - Example Developments", [], givenNames)).toBe("Example Developments");
    expect(organizationName("Jane Doe Holdings Inc.", [], givenNames)).toBe("Jane Doe Holdings Inc");
    expect(organizationName("Jane Doe Centre", [], givenNames)).toBe("Jane Doe Centre");
  });

  test("given names come from the lobbyists themselves", () => {
    const lobbyist = (first: string, last: string) => `<Registrant><FirstName>${first}</FirstName><LastName>${last}</LastName></Registrant>`;
    const janes = ["Doe", "Roe", "Poe", "Coe", "Loe", "Moe"].map((last) => lobbyist("Jane", last)).join("");
    expect(commonGivenNames([janes, lobbyist("Zelda", "Doe").repeat(9)])).toEqual(new Set(["JANE"]));
  });

  test("offices never carry a name", () => {
    expect(officeName("Mayor Jane Doe", "Member of Council")).toBe("Mayor's Office");
    expect(officeName("Jane Doe", "Member of Council")).toBe("City Council");
    expect(officeName("Community Planning", "Employee of the City")).toBe("City Planning");
    expect(officeName("Jane Doe", "Employee of the City")).toBeNull();
  });
});

test("a registration is reduced to companies, years and offices", () => {
  const entry = readRegistration(
    "<SMNumber>SM1</SMNumber><Type>Consultant</Type><SubjectMatter>Planning and Development Application, Zoning By-law</SubjectMatter>" +
      "<Particulars>Rezoning of 12 Main St for Jane Doe, 416-555-0100</Particulars><InitialApprovalDate>2021-01-01</InitialApprovalDate>" +
      "<Registrant><FirstName>John</FirstName><LastName>Roe</LastName><Phone>416-555-0199</Phone></Registrant>" +
      "<Communication><POH_Office>Ward 1</POH_Office><POH_Type>Member of Council</POH_Type><POH_Name>Ann Poe</POH_Name><CommunicationDate>2022-03-01</CommunicationDate></Communication>" +
      "<BENEFICIARY><Type>Client</Type><Name>Example Homes Inc.</Name></BENEFICIARY><Firm><Type>Consultant</Type><Name>John Roe</Name></Firm>",
  );
  expect(entry).toEqual({
    client: "Example Homes Inc", firm: "an independent lobbyist", years: [2022],
    topics: ["zoning", "planning and development"], sites: ["12 Main Street"], offices: ["City Council"],
  });
  expect(JSON.stringify(entry)).not.toMatch(/Doe|Roe|Poe|416/);
});

test("lobbying that ended years ago is left out", () => {
  const today = new Date("2026-12-25");
  expect(isRecent({ years: [2016, 2017] }, today)).toBe(false);
  expect(isRecent({ years: [2021] }, today)).toBe(false);
  expect(isRecent({ years: [2018, 2022] }, today)).toBe(true);
});

test("topics are plain words", () => {
  expect(topicsOf("Signs;Planning and Development Application, Minor Variance")).toEqual([
    "small exceptions to zoning", "signs", "planning and development",
  ]);
});

test("one entry per client and firm, the most recent first", () => {
  const entry = (change: Partial<Registration>): Registration => ({
    client: "Example Developments", firm: "Firm LLP", years: [2020], topics: ["zoning"], sites: ["12 Main Street"], offices: ["City Council"], ...change,
  });
  const found = summarize(
    [
      entry({}),
      entry({ client: "Example Development Group Inc.", years: [2021], sites: ["10-14 Main Street", "3 Side Road"] }),
      entry({ firm: "Other LLP", years: [2024] }),
      entry({ sites: ["99 Main Street"] }),
    ],
    "12 Main Street",
  );
  expect(found.map(({ firm }) => firm)).toEqual(["Other LLP", "Firm LLP"]);
  expect(found[1]).toMatchObject({
    years: [{ year: 2020, paid: 0 }, { year: 2021, paid: 0 }], totalPaid: 0, sites: ["3 Side Road"], matchedBy: "address",
  });
});
