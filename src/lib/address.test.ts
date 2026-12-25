import { describe, expect, it } from "vitest";
import { addressFromLine, streetAddress } from "./address";

describe("street addresses", () => {
  it.each([
    ["46", "3 AVENUE", "46 3rd Avenue"],
    ["103", "EAST 10 STREET", "103 East 10th Street"],
    ["167", "BEACH 112 STREET", "167 Beach 112th Street"],
    ["254", "WEST 31ST STREET", "254 West 31st Street"],
    ["376", "SCHERMERHORN STREET", "376 Schermerhorn Street"],
  ])("writes %s and %s as people do", (houseNumber, street, shown) => {
    expect(streetAddress(houseNumber, street)).toBe(shown);
  });

  it("never mistakes the house number for the street", () => {
    expect(addressFromLine("2435 AVENUE U")).toBe("2435 Avenue U");
    expect(addressFromLine("83-28 268 STREET")).toBe("83-28 268th Street");
    expect(addressFromLine("WEST FORDHAM ROAD")).toBe("West Fordham Road");
  });
});
