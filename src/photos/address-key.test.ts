import { describe, expect, it } from "vitest";
import { addressKey } from "./address-key";

describe("addressKey", () => {
  it.each([
    ["1009 Fifth Avenue", "1009 5th Ave"],
    ["200 West 57th Street, New York", "200 W. 57 St"],
    ["12, rue de Rivoli", "12 Rue de Rivoli, Paris"],
    ["5 Bd Saint-Michel", "5 boulevard Saint-Michel"],
    ["40 Cours Gambetta", "40 cours Gambetta"],
    ["11 Savile Row W1", "11 Savile Row"],
    ["30 Snowsfields, London", "30 Snowsfields SE1 3SU"],
  ])("%s is the same as %s", (one, other) => {
    expect(addressKey(one)).toBe(addressKey(other));
  });

  it.each([
    ["376 Main Street", "76 Main Street"],
    ["200 Park Avenue", "200 Park Avenue South"],
    ["10 West 4th Street", "10 East 4th Street"],
  ])("%s is not %s", (one, other) => {
    expect(addressKey(one)).not.toBe(addressKey(other));
  });

  it("needs a house number", () => {
    expect(addressKey("Rue de Rivoli")).toBeNull();
    expect(addressKey("Chrysler Building")).toBeNull();
    expect(addressKey("1717")).toBeNull();
    expect(addressKey("18th Avenue")).toBeNull();
  });
});
