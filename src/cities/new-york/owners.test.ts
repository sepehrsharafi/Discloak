import { describe, expect, test } from "vitest";
import { classifyOwner, displayName, hasNoOwner, joinBrokenLine, namesOwnerOnly } from "./owners";

describe("private people are never named", () => {
  test.each([
    "SINGH, SEWAK",
    "JOHN SMITH",
    "SMITH FAMILY TRUST",
    "THE JOSEPH C. LANDA REVOCABLE LIVING TRUST 50%",
    "ESTATE OF X",
    "ESTATE OF MARY DWANE LLC",
    "BAHADUR SINGH IRREV ASSET MGMT TRUST",
    "THOMAS J. REILLY 2021 IRREVOCABLE INC. ONLY TRUSTS",
    "THE 1617 CASTLETON AVENUE LAND TRUST",
    "ELENA FLOCOS C/O 1922 78TH ST, APT2A, BK, NY 11214",
    "YIMING CHEN C/O FONG WONG AND WU, PLLC",
    "ELLIOT SCHWARTZ AS JOINT TENANTS WITH RIGHT",
    "307 PARTNERS REALTY SAMUEL HALBERG",
    "MICHAEL A. SOLLITTO JR. AND MICHELE SOLLITTO AS CO",
    "MARTIN OLINER PC",
    "JOHN SMITH (PROPERTIES)",
    "DOE, JANE REALTY (ABC)",
    "DOE, JANE REALTY",
    "SMITH (LIFE ESTATE)",
  ])("%s", (name) => expect(classifyOwner(name)).toBe("private"));
});

describe("surnames and initials that look like company words stay private", () => {
  test.each([
    "CHURCH, DIANE",
    "GLORIA CHURCH",
    "BROOKS-CHURCH, GENNA",
    "ELLIOT CHURCH, ROBIN",
    "TEMPLE, SHIRLEY",
    "PAUL TEMPLE",
    "BISHOP LEON P",
    "HERMAN COUNCIL",
    "CO T TRAN",
    "WONG, L P",
    "JOSE L.P.",
    "LIN, PAK LINC",
    "CORPUZ, MARIA",
    "IGLESIA, MARK",
    "PARISH, MICHAEL",
    "JEAN BAPTISTE",
  ])("%s", (name) => expect(classifyOwner(name)).toBe("private"));
});

describe("missing owners are private", () => {
  test.each(["", " ", "91-10", "UNAVAILABLE OWNER", "NAME NOT ON FILE", "UNKNOWN", "OWNERS REP", "PR", "Not Applicable", "LLC"])(
    "%j",
    (name) => expect(classifyOwner(name)).toBe("private"),
  );
});

describe("an unknown owner is not a private one", () => {
  test.each(["", " ", "UNAVAILABLE OWNER", "NAME NOT ON FILE", "UNKNOWN", "N/A", "NO OWNER", "OWNER NAME UNAVAILABLE", "OWNER/AGENT"])(
    "%j is nobody",
    (recorded) => expect(hasNoOwner(recorded)).toBe(true),
  );
  test.each(["NO NAME GIVEN, JANE", "DOE, UNKNOWN", "SINGH, SEWAK", "OWNERS 402 MARION LLC", "NA, LI"])("%j is somebody", (recorded) =>
    expect(hasNoOwner(recorded)).toBe(false),
  );
});

describe("companies are named", () => {
  test.each([
    ["80-88 FLATBUSH LLC", "80-88 Flatbush LLC"],
    ["TOWNHOUSE RENTAL V, L.L.C.", "Townhouse Rental V, L.L.C."],
    ["ALLOY DEVELOPMENT", "Alloy Development"],
    ["1747 ASSOCIATES", "1747 Associates"],
    ["BEDFORD PARK REALTYCORP", "Bedford Park Realtycorp"],
    ["246 WEST 21ST STREET OWNERS, L.P.", "246 West 21st Street Owners, L.P."],
    ["147 BLEEKER STREET LIMITED LIABILITY COMPANY", "147 Bleeker Street Limited Liability Company"],
    ["ROMAN CATHOLIC CHURCH OF ST. MARY, GATE OF HEAVEN", "Roman Catholic Church of St. Mary"],
    ["U.S. BANK NATIONAL ASSOCIATION, AS TRUSTEE FOR STR", "U.S. Bank National Association"],
  ])("%s", (recorded, shown) => {
    expect(classifyOwner(recorded)).toBe("company");
    expect(displayName(recorded)).toBe(shown);
  });
});

describe("people written behind a company are cut off", () => {
  test.each([
    ["945 E 9 ST LLC C/O MARK ADJMI", "945 E 9 St LLC"],
    ["FIRST AVE 945 REALTY LLC/SABAH SHEMEL", "First Ave 945 Realty LLC"],
    ["918 GATES HOLDINGS LLC-SHAINDY JACOB MEMBER", "918 Gates Holdings LLC"],
    ["520 MADISON OWNERS, L.L.C. ATTN: TRACEY FRAZZETTA", "520 Madison Owners, L.L.C."],
    ["EQUITY TRUST COMPANY CUSTODIAN FBO DONG LIN IRA", "Equity Trust Company"],
    ["ROCKEFELLER CENTER PROPERTIES (RCP)", "Rockefeller Center Properties"],
    ["MARLENE REALTY CO (JANE DOE", "Marlene Realty Co"],
    ["HWZ, LLC MARIA WINIKOR", "HWZ, LLC"],
  ])("%s", (recorded, shown) => {
    expect(classifyOwner(recorded)).toBe("company");
    expect(displayName(recorded)).toBe(shown);
    expect(namesOwnerOnly(recorded)).toBe(false);
  });
});

test.each([
  "NYC DEPARTMENT OF PARKS AND RECREATION",
  "NYC HOUSING AUTHORITY",
  "CITY OF NEW YORK",
  "UNITED STATES POSTAL SERVICE",
  "MTA - LIRR",
  "BROOKLYN PUBLIC LIBRARY",
  "NYC ECONOMIC DEVELOPMENT CORPORATION",
  "REPUBLIC OF KENYA",
])("%s is a public body", (name) => expect(classifyOwner(name)).toBe("public_body"));

test("a company that sounds public is still a company", () => {
  expect(classifyOwner("NYC PACT PRESERVATION PARTNERS LLC")).toBe("company");
  expect(classifyOwner("LIBERTY DEPARTMENT STORES 3 INC")).toBe("company");
});

test("the stray space in long names is removed", () => {
  expect(joinBrokenLine("IMPACCT HOUSING DEVELOPMENT FUND CORPORA TION")).toBe(
    "IMPACCT HOUSING DEVELOPMENT FUND CORPORATION",
  );
  expect(joinBrokenLine("80-88 FLATBUSH LLC")).toBe("80-88 FLATBUSH LLC");
});
