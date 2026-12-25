import { describe, expect, test } from "vitest";
import { kindOf, tidyDescription, type Proposal } from "./kinds";

const kind = (description: string, figures: Partial<Proposal> = {}) =>
  kindOf({
    form: "Full planning permission",
    homes: 0,
    homesBefore: 0,
    floors: 0,
    workspace: 0,
    ...figures,
    description: tidyDescription(description),
  });

describe("new buildings", () => {
  test.each<[string, Partial<Proposal>?]>([
    ["Demolition of existing garage and erection of a two-storey dwelling with associated parking"],
    ["Erection of 1no. two storey dwellinghouse (2 bed/3 person)"],
    ["Demolition of existing dwelling and erection of a new house, with a single storey rear extension", { homes: 1 }],
    ["Erection of a part three, part four storey building comprising nine self-contained flats", { homes: 9 }],
    ["Demolition of existing building and redevelopment of the site to provide 13 homes", { homes: 13 }],
    ["3 x two storey, 2 bed, fully detached dwellings with associated parking", { homes: 3 }],
    ["Demolition of existing buildings and change of use of land for a phased redevelopment", { homes: 452 }],
    ["Demolition of the public house and erection of a 10-storey hotel building", { floors: 10 }],
    // Without any figures the words have to be clear.
    ["Replacement dwelling"],
    ["Demolition of existing buildings. Redevelopment to provide purpose-built student accommodation"],
  ])("%s", (description, figures) => {
    expect(kind(description, figures)).toBe("new_building");
  });
});

describe("conversions", () => {
  test.each<[string, Partial<Proposal>]>([
    ["Change of use from offices (Use Class E) to residential (Use Class C3) to create 419 self-contained flats", { homes: 419 }],
    ["Construction of an additional storey to provide 6no. self-contained flats", { homes: 6 }],
    ["Partial demolition, refurbishment and extension of existing building to provide a hotel", { workspace: 5032 }],
    ["Retention, refurbishment, conversion and extension of the existing building", { homes: 1014 }],
  ])("%s", (description, figures) => {
    expect(kind(description, figures)).toBe("conversion");
  });
});

describe("too small, or no building at all", () => {
  test.each<[string, Partial<Proposal>?]>([
    ["Erection of a single storey rear extension to dwelling"],
    ["Replacement of all windows with new double glazed units"],
    ["Rebuild of the single storey section to the east of the dwelling"],
    ["Redevelopment of the garden, with a new driveway of new-build house"],
    ["Conversion of dwellinghouse into two self-contained flats", { homes: 2, homesBefore: 1 }],
    ["Change of use from dwelling to a 9-bed HMO", { homes: 9, homesBefore: 1 }],
    ["Erection of single storey outbuilding in the rear garden for use as a gym"],
    ["Demolition of two existing garages and erection of home office outbuilding"],
    ["Variation of condition 2 of permission 21/P1907 for the erection of a building with 98 homes", { homes: 98 }],
    ["Details submitted pursuant to condition 3 of permission 22/0001 for the erection of 64 homes", { homes: 64 }],
    ["Use of an area of the park for a winter event for a temporary three year period", { workspace: 90000 }],
  ])("%s", (description, figures) => {
    expect(kind(description, figures)).toBeNull();
  });
});

test("only whole buildings count as demolition", () => {
  const form = "Prior Approval: Demolition of building";
  expect(kind("Prior notification to demolish the existing buildings", { form })).toBe("demolition");
  expect(kind("Demolition of a block of garages", { form })).toBeNull();
  expect(kind("Demolition of vacant and redundant hospital buildings within the hospital site")).toBe("demolition");
});
