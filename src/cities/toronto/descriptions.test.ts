import { expect, test } from "vitest";
import { readFloors, readHomes } from "./descriptions";

test.each([
  ["Proposed 18-storey mixed-use residential building with ground-floor retail space.", 18],
  ["Proposal to demolish the existing one-storey house and construct a new two storey SFD.", 2],
  ["Two towers of 36 and 31storeys, connected by a 5-storey podium.", 36],
  ["The proposed buildings are four (4) and eleven (11) stories in height.", 11],
  ["Demolish the existing 1-storey commercial plaza and replace it with a 10-storey mixed-use building", 10],
  ["Construct a thirty-five storey tower", 35],
])("%s", (text, floors) => expect(readFloors(text)).toBe(floors));

test.each([
  "Retrofit of the existing 15-storey office building to create a rental apartment development.",
  "Site Plan Approval for a 7-storey addition to the existing building.",
  "Construct 2 storeys below grade.",
  "Proposed 2.5 storey house",
  "Mixed-use building with 372 storeys",
  "Removal of the holding provision",
])("no floors in: %s", (text) => expect(readFloors(text)).toBeUndefined());

test.each([
  ["A total of 1,748 dwelling units, including 213 dwelling units for seniors.", 1748],
  ["The proposed development consists of 40 units, including 4 one bedroom units. Residential parking.", 40],
  ["A 14-storey, 190-unit residential apartment building.", 190],
])("%s", (text, homes) => expect(readHomes(text)).toBe(homes));

test.each([
  "One building contains 15 residential units and the other contains 43 residential units.",
  "Retaining the existing 24 rental dwelling units.",
  "Residential GFA (9,52 9 dwelling units)",
  "Two commercial buildings, one with 6 units",
])("no homes in: %s", (text) => expect(readHomes(text)).toBeUndefined());
