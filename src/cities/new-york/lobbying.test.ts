import { describe, expect, test } from "vitest";
import {
  companyPhrase,
  type FilingRow,
  isPrivateClient,
  isPrivateLobbyist,
  namesAddress,
  namesCompany,
  officeName,
  otherSites,
  paymentsByYear,
  summarizeFilings,
  topicsOf,
} from "./lobbying";

describe("matching by address", () => {
  const named = (content: string, address = "376 Schermerhorn Street") => namesAddress(content, address, "Brooklyn");

  test("spelling does not matter", () => {
    expect(named("Permits for 376 SCHERMERHORN ST., Brooklyn")).toBe(true);
    expect(named("Land use at 730 5th Ave", "730 Fifth Avenue")).toBe(true);
  });

  test("part of a house number is not a match", () => {
    expect(named("Permits for 376 Schermerhorn Street", "76 Schermerhorn Street")).toBe(false);
    expect(named("Permits for 1376 Schermerhorn Street")).toBe(false);
    expect(named("Block 1, 5th Avenue", "1 Fifth Avenue")).toBe(false);
  });

  test("a longer street name is another street", () => {
    expect(named("Offices at 200 Park Avenue South", "200 Park Avenue")).toBe(false);
  });

  test("the same address in another borough is not a match", () => {
    expect(named("Rezoning of 100 Main Street, Staten Island", "100 Main Street")).toBe(false);
    expect(named("Rezoning of 100 Main Street, Brooklyn", "100 Main Street")).toBe(true);
  });
});

describe("matching by company", () => {
  const matches = (company: string, client: string) => {
    const phrase = companyPhrase(company);
    return phrase !== null && namesCompany(client, phrase);
  };

  test.each([
    ["ALLOY DEVELOPMENT", "Alloy Development Holdings LLC on behalf of 80 Flatbush Avenue, LLC"],
    ["THE DURST ORGANIZATION", "The Durst Organization L.P."],
    ["PROLOGIS, INC.", "2731 W 12th Street LLC on behalf of Prologis, L.P."],
    ["BFM REALTY LLC", "Myrtle Rezoning LLC on behalf of Myrtle Rezoning LLC, BFM Realty LLC and 712 Myrtle LLC"],
  ])("%s is %s", (company, client) => expect(matches(company, client)).toBe(true));

  test.each([
    ["GREEN REALTY LLC", "SL Green Realty Corp."],
    ["PHOENIX CO., LTD.", "Phoenix Houses of New York, Inc."],
    ["ONE LOVE LLC", "The One Love Foundation, Inc."],
    ["ALLOY REALTY LLC", "Alloy Development Holdings LLC"],
  ])("%s is not %s", (company, client) => expect(matches(company, client)).toBe(false));

  test.each(["REALTY HOLDINGS LLC", "80-88 FLATBUSH LLC", "BROOKLYN DEVELOPMENT GROUP", "WATER STREET PARTNERS LLC", "1747 ASSOCIATES"])(
    "%s says too little to match on",
    (company) => expect(companyPhrase(company)).toBeNull(),
  );

  test("the lot's own street does not set a company apart", () => {
    expect(companyPhrase("PLYMOUTH OWNER LLC", "PLYMOUTH ST")).toBeNull();
  });
});

describe("public offices", () => {
  test.each([
    ["Buildings, Department of (DOB)  Jane Doe", "Department of Buildings"],
    ["NYC Council Members Crystal Hudson - District No. 35", "City Council"],
    ["NYC Council - Committee Staff  Jane Doe", "City Council"],
    ["Borough President - Manhattan  Jane Doe", "Manhattan Borough President"],
    ["Community Boards Brooklyn Board No. 2 Jane Doe", "Brooklyn Community Board 2"],
    ["Mayor, Office of the (OTM) Deputy Mayor(s) Jane Doe", "Mayor's Office"],
    ["Economic Development Corporation, NYC (NYCEDC)  Jane Doe", "NYC Economic Development Corporation"],
    ["City Planning Commission (CPC)  not yet known not yet known", "City Planning Commission"],
    ["Design Commission, The Public  Jane Doe", "Public Design Commission"],
    ["Comptroller, Office of  Jane Doe", "Office of the Comptroller"],
    ["Public Advocate  Jane Doe", "Public Advocate"],
  ])("%s", (target, office) => expect(officeName(target)).toBe(office));

  test("an entry that cannot be reduced to an office is dropped", () => {
    expect(officeName("Jane Doe")).toBeNull();
    expect(officeName("Doe, Jane  Assistant")).toBeNull();
    expect(officeName("")).toBeNull();
  });
});

describe("private people in the filings", () => {
  test("clients count as people unless they look like an organization", () => {
    expect(isPrivateClient("Donald E. Graham", "Donald Graham")).toBe(true);
    expect(isPrivateClient("Paul Doe and Jane Doe")).toBe(true);
    expect(isPrivateClient("Estate of Jane Doe")).toBe(true);
    expect(isPrivateClient("Henry Street Settlement")).toBe(false);
    expect(isPrivateClient("Alloy Development Holdings LLC")).toBe(false);
  });

  test("a firm named after one of its own lobbyists is a person", () => {
    expect(isPrivateLobbyist("Jane Q. Doe, Esq.", ["John Roe", "Jane Doe"])).toBe(true);
    expect(isPrivateLobbyist("Jane Doe, P.C.", ["Jane Doe"])).toBe(false);
    expect(isPrivateLobbyist("Cozen O'Connor", ["Jane Doe"])).toBe(false);
  });
});

test("topics are plain words and never quote the filing", () => {
  expect(topicsOf(["Determination regarding real property - Real Estate Issues / Permits & approvals"])).toBe(
    "real estate and permits",
  );
  expect(topicsOf(["Call Jane Doe at 212-555-0100 or jane@example.com"])).toBe("city decisions");
});

test("other sites are listed once, without the searched one", () => {
  const texts = ["80 Flatbush Avenue, LLC and 168 Plymouth Street, LLC", "PERMITS FOR 80 FLATBUSH AVE. AND 376 SCHERMERHORN ST"];
  expect(otherSites(texts, "376 Schermerhorn Street")).toEqual(["80 Flatbush Avenue", "168 Plymouth Street"]);
});

const filing = (id: string, year: string, paid: string, change: Partial<FilingRow> = {}) => ({
  periodic_id: id,
  report_year: year,
  compensation_total: paid,
  client_name: "Alloy Development Holdings LLC on behalf of 80 Flatbush Avenue, LLC",
  lobbyist_name: "Kasirer LLC",
  lobbyist_targets: "Buildings, Department of (DOB)  Jane Doe; Finance, Department of (DOF)  John Roe",
  matchedBy: "company" as const,
  ...change,
});

test("a filing that appears twice is paid once", () => {
  expect(paymentsByYear([filing("1", "2021", "12000"), filing("1", "2021", "12000"), filing("2", "2022", "500.5")])).toEqual([
    { year: 2021, paid: 12000 },
    { year: 2022, paid: 500.5 },
  ]);
});

describe("summing up filings", () => {
  test("one entry per client and firm, largest first", () => {
    const entries = summarizeFilings(
      [
        filing("1", "2022", "1000", { lobbyist_name: "Small Firm LLC" }),
        filing("2", "2022", "12000"),
        filing("3", "2021", "12000", { client_name: "Alloy Development Holdings LLC" }),
        filing("4", "2023", "0"),
      ],
      "376 Schermerhorn Street",
    );
    expect(entries.map(({ firm, totalPaid }) => [firm, totalPaid])).toEqual([["Kasirer LLC", 24000], ["Small Firm LLC", 1000]]);
    expect(entries[0]).toMatchObject({
      client: "Alloy Development Holdings LLC",
      years: [{ year: 2021, paid: 12000 }, { year: 2022, paid: 12000 }],
      sites: ["80 Flatbush Avenue"],
      officesContacted: ["Department of Buildings", "Department of Finance"],
      matchedBy: "company",
    });
  });

  test("no private person's name leaves the server", () => {
    const people = { lobbyist_name: "Jane Doe", lobbyist_po: "Jane Doe" };
    const entries = summarizeFilings(
      [filing("1", "2022", "1000", people), filing("2", "2022", "1000", { client_name: "Victor Example", client_po: "Victor Example" })],
      "376 Schermerhorn Street",
    );
    expect(entries.map(({ firm }) => firm)).toEqual(["an independent lobbyist"]);
    expect(JSON.stringify(entries)).not.toMatch(/Jane|Doe|Roe|Victor|lobbyist_name/);
  });
});
