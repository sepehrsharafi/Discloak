import { expect, test } from "vitest";
import { siteAddress, type SiteFields } from "./addresses";

test.each<[SiteFields, string]>([
  [{ site_number: "41", street_name: "Manchester Street" }, "41 Manchester Street"],
  [{ site_number: "1A", street_name: "FORESTDALE" }, "1A Forestdale"],
  [{ site_name: "106, Alexandra Park Road, London, N10 2AE" }, "106 Alexandra Park Road"],
  [{ site_name: "18 Haling Park Road\rSouth Croydon\rCR2 6NE\r" }, "18 Haling Park Road"],
  [{ site_name: "71-77 STATION APPROACH", street_name: "SOUTH RUISLIP" }, "71-77 Station Approach"],
  [{ site_name: "9 ST MARGARETS AVENUE", site_number: 9, street_name: "HILLINGDON" }, "9 St Margarets Avenue"],
  [{ site_name: "Development At 203", street_name: "Balfour Road" }, "203 Balfour Road"],
  [{ site_name: "Land Rear Of 143 Erith Road\rBexleyheath\rKent" }, "Land Rear of 143 Erith Road"],
  [{ site_name: "Garage Block Adjacent To 58", street_name: "Latimer Road" }, "Garage Block Adjacent to 58 Latimer Road"],
  [{ site_name: "ORCHARD WHARF, ORCHARD PLACE, LONDON, E14" }, "Orchard Wharf, Orchard Place"],
  [{ site_name: "Street Record", street_name: "Murray Mews" }, "Murray Mews"],
  [{ site_name: "56 - 58 Marsh Wall, London E14 9TP" }, "56-58 Marsh Wall"],
  [{}, ""],
])("%o reads as %s", (fields, address) => {
  expect(siteAddress(fields)).toBe(address);
});
