import { expect, test } from "vitest";
import { lotIdFromNumber, lotIdFromParts, splitLotId } from "./lots";

test("every shape of a lot number becomes ten digits", () => {
  expect(lotIdFromNumber("3001747501")).toBe("3001747501");
  expect(lotIdFromNumber("3001747501.00000000")).toBe("3001747501");
  expect(lotIdFromParts("3", "174", "7501")).toBe("3001747501");
  expect(lotIdFromParts("Brooklyn", "00174", "7501")).toBe("3001747501");
  expect(lotIdFromParts("STATEN ISLAND", "13", "82")).toBe("5000130082");
});

test("broken lot numbers are refused", () => {
  expect(lotIdFromNumber(undefined)).toBeUndefined();
  expect(lotIdFromNumber("0")).toBeUndefined();
  expect(lotIdFromNumber("9001747501")).toBeUndefined();
  expect(lotIdFromNumber("3000000001")).toBeUndefined();
  expect(lotIdFromParts("Hoboken", "174", "1")).toBeUndefined();
  expect(lotIdFromParts("3", undefined, "1")).toBeUndefined();
});

test("a lot number splits into the parts other datasets use", () => {
  expect(splitLotId("3001747501")).toEqual({ borough: "3", block: "174", lot: "7501" });
});
