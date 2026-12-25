import { expect, test } from "vitest";
import { isMeant, plain } from "./places";

test("typed and recorded addresses compare equal", () => {
  expect(plain("56 – 58 King's Rd")).toBe(plain("56-58 Kings Road"));
  expect(plain("12 High St")).toBe("12 high street");
  expect(plain("St Johns Close")).toBe("st johns close");
});

test("wild guesses of the address search are recognized", () => {
  expect(isMeant("Lydden Road", "lydden rd")).toBe(true);
  expect(isMeant("King's Road", "king")).toBe(true);
  expect(isMeant("Camden Road", "lydden road")).toBe(false);
});
