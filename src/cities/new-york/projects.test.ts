import { describe, expect, test } from "vitest";
import { projectSourceUrl, readFiling } from "./projects";

type Row = Parameters<typeof readFiling>[0];

const row = (change: Partial<Row> = {}): Row => ({
  job_filing_number: "B00000001-I1",
  job_type: "New Building",
  filing_status: "Approved",
  house_no: "320F",
  street_name: "BEACH  101 STREET",
  borough: "Queens",
  block: "9697",
  lot: "47",
  bin: "4000001",
  latitude: "40.7065",
  longitude: "-73.8047",
  nta: "Jamaica",
  proposed_no_of_stories: "25",
  proposed_dwelling_units: "2",
  proposed_height: "35",
  total_construction_floor_area: "1857",
  job_description: "NEW HOUSE FOR JANE DOE",
  ...change,
});
const lot = { lat: 40.7063, lon: -73.8045, address: "320F BEACH 101 STREET", squareFeet: 4_000 };

describe("reading a filing", () => {
  test("a doubtful number is dropped, the project stays", () => {
    const project = readFiling(row(), lot)?.project;
    expect(project).toMatchObject({ address: "320F Beach 101st Street", homes: 2, lotId: "4096970047", area: ["Jamaica"] });
    expect(project?.floors).toBeUndefined();
  });

  test("the description is never kept, because it can name people", () => {
    expect(JSON.stringify(readFiling(row(), lot))).not.toMatch(/jane|doe/i);
  });

  test("garages and withdrawn filings are no projects", () => {
    expect(readFiling(row({ house_no: "320F GAR" }), lot)).toBeNull();
    expect(readFiling(row({ filing_status: "Filing Withdrawn" }), lot)).toBeNull();
  });

  test("a wrong pin moves to the lot and loses its neighborhood", () => {
    const project = readFiling(row({ latitude: "40.6945", longitude: "-73.8421" }), lot)?.project;
    expect(project).toMatchObject({ lat: lot.lat, lon: lot.lon, lotId: "4096970047" });
    expect(project?.area).toBeUndefined();
  });

  test("a wrong lot is not used to look up an owner", () => {
    const elsewhere = { ...lot, lat: 40.73, address: "943 TELLER AVENUE" };
    expect(readFiling(row(), elsewhere)?.project).toMatchObject({ lat: 40.7065, lotId: undefined });
  });

  test("without a pin the lot is the place, and without either there is no project", () => {
    const unpinned = row({ latitude: undefined, longitude: undefined });
    expect(readFiling(unpinned, lot)?.project).toMatchObject({ lat: lot.lat, lon: lot.lon });
    expect(readFiling(unpinned)).toBeNull();
  });
});

test("the public record opens as a table without anyone's name", () => {
  const url = decodeURIComponent(projectSourceUrl({ id: "B00000001-I1" }));
  expect(url).toContain("https://data.cityofnewyork.us/d/w9ak-ipjd/explore/query/SELECT job_filing_number");
  expect(url).toContain("WHERE job_filing_number='B00000001-I1'");
  expect(url).not.toMatch(/owner|applicant|description/);
});
