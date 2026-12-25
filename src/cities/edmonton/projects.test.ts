import { describe, expect, it } from "vitest";
import { officialStreet, siteAddress } from "./addresses";
import { homesInDevelopment, kindOfBuilding, kindOfDevelopment, projectSourceUrl, toProject } from "./projects";

const commercial = { job_category: "Commercial Final", work_type: "(01) New" };

describe("kindOfBuilding", () => {
  it("keeps homes and larger buildings", () => {
    expect(kindOfBuilding({ job_category: "Single, Semi-detached & Rowhousing", work_type: "(01) Building - New" })).toBe("new_building");
    expect(kindOfBuilding({ ...commercial, building_type: "Apartments (310)", units_added: "44" })).toBe("new_building");
    const shop = { ...commercial, building_type: "Retail and Shops (510)", job_description: "To construct a new commercial building" };
    expect(kindOfBuilding({ ...shop, construction_value: "1500000" })).toBe("new_building");
    expect(kindOfBuilding({ ...shop, construction_value: "36000" })).toBeNull();
  });

  it("drops fences around building sites", () => {
    expect(kindOfBuilding({ ...commercial, building_type: "Hoarding (910)", construction_value: "900000" })).toBeNull();
  });

  it("tells a demolished house from a demolished garage", () => {
    const work = (job_description: string) => kindOfBuilding({ job_category: "Home Improvement", job_description });
    expect(work("To demolish a Single Detached House and detached Garage.")).toBe("demolition");
    expect(work("** To demolish an Accessory building (detached Garage).")).toBeNull();
    expect(work("To demolish a detached Garage.")).toBeNull();
  });

  it("counts foundations as the start of a new building, unless for an addition", () => {
    const foundations = { ...commercial, work_type: "(04) Footing & Foundation", building_type: "Apartments (310)" };
    expect(kindOfBuilding({ ...foundations, job_description: "FOOTINGS ONLY for future apartment building" })).toBe("new_building");
    expect(kindOfBuilding({ ...foundations, job_description: "FOOTINGS ONLY for proposed addition" })).toBeNull();
  });
});

describe("kindOfDevelopment", () => {
  const kind = (description_of_development: string) => kindOfDevelopment({ description_of_development });

  it("reads what is done to the first building named", () => {
    expect(kind("To construct a Residential Use building in the form of a Single Detached House with a front attached Garage.")).toBe("new_building");
    expect(kind("To demolish and construct a Residential Use building in the form of a Backyard House")).toBe("new_building");
    expect(kind("Construction of (a) new building(s) of Residential Building, Row Housing (5 + principal units), 5 Dwelling(s)")).toBe("new_building");
    expect(kind("To construct exterior alterations to a Residential Use building")).toBeNull();
    expect(kind("To construct an Accessory building (detached Garage)")).toBeNull();
    expect(kind("To develop a Secondary Suite in the Basement of a Single Detached House")).toBeNull();
    expect(kind("To construct a Minor Industrial Use building, existing without permits.")).toBeNull();
  });

  it("keeps offices that become homes", () => {
    expect(kind("To convert an Office building to Residential Use (344 Dwellings of Multi-unit Housing)")).toBe("conversion");
    expect(kind("To change the use from General Retail Store to Specialty Food Service")).toBeNull();
  });
});

describe("homesInDevelopment", () => {
  it("counts suites the way building permits do", () => {
    expect(homesInDevelopment("To construct a Residential Use building in the form of a 4 Dwelling Row House with 4 secondary suites")).toBe(8);
    expect(homesInDevelopment("To construct a Single Detached House and to develop a Secondary Suite in the Basement")).toBe(2);
    expect(homesInDevelopment("Row Housing (6 principal Dwellings and 6 Secondary Suites, total of 12 Dwellings)")).toBe(12);
  });

  it("stays silent when the number of suites is not given", () => {
    expect(homesInDevelopment("To construct a Semi-detached House with Secondary Suites in the basements")).toBeUndefined();
    expect(homesInDevelopment("To construct a Single Detached House with Secondary Suite(s)")).toBeUndefined();
  });
});

it("siteAddress drops units and garden suites", () => {
  expect(siteAddress("B1, 9502 - 86 STREET NW")).toBe("9502 86 STREET NW");
  expect(siteAddress("10991G - 72 AVENUE NW")).toBe("10991 72 AVENUE NW");
  expect(siteAddress("10125 108 STREET NW")).toBe("10125 108 STREET NW");
});

it("knows what everybody calls 82 Avenue", () => {
  expect(officialStreet("10425 whyte ave nw")).toBe("10425 82 Avenue nw");
  expect(officialStreet("10425 Whyte Aven")).toBe("10425 82 Avenue");
  expect(officialStreet("12 Whytewood Road")).toBe("12 Whytewood Road");
});

describe("toProject", () => {
  const today = new Date().toISOString().slice(0, 10);
  const building = {
    id: "1-1", kind: "new_building" as const, stage: "approved_to_build" as const, isDevelopment: false,
    issued: today, shownFor: 36, address: "10 1 STREET NW", homes: 60, value: 1,
  };
  const approval = { ...building, id: "100000-001", stage: "plans_approved" as const, isDevelopment: true, floors: 6 };
  const site = { lat: 53.5, lon: -113.5 };

  it("takes the height from the approval when the building permit leaves it out", () => {
    expect(toProject([building, approval], site)).toMatchObject({ id: "1-1", floors: 6 });
    expect(toProject([{ ...building, floors: 5 }, approval], site)?.floors).toBe(5);
    expect(toProject([building, approval, { ...approval, floors: 20 }], site)?.floors).toBeUndefined();
  });
});

it("links to the list a record came from", () => {
  expect(projectSourceUrl({ id: "694583011-002" })).toContain("2ccn-pwtu");
  expect(projectSourceUrl({ id: "2-654157737" })).toContain("24uj-dj8v");
});
