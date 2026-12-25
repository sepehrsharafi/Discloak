import { describe, expect, test, vi } from "vitest";
import { askAgain, firstFound } from "./ask-again";

const after = <Answer>(milliseconds: number, answer: Answer) =>
  new Promise<Answer>((resolve) => setTimeout(resolve, milliseconds, answer));
const outage = async () => Promise.reject(new Error("503"));

describe("askAgain", () => {
  test("a quick answer needs one request", async () => {
    const ask = vi.fn(async () => "found");
    expect(await askAgain(ask, ask, 20)).toBe("found");
    expect(ask).toHaveBeenCalledTimes(1);
  });

  test("a hanging or failed request is sent once more", async () => {
    const hanging = vi.fn(() => after(1, "second")).mockImplementationOnce(() => after(500, "first"));
    expect(await askAgain(hanging, hanging, 5)).toBe("second");
    expect(await askAgain(outage as () => Promise<string>, async () => "second", 20)).toBe("second");
  });

  test("an outage throws", async () => {
    await expect(askAgain(outage, outage, 20)).rejects.toThrow("503");
  });
});

describe("firstFound", () => {
  const nothing = async () => [] as string[];

  test("the second source helps when the first finds nothing, is slow or is down", async () => {
    const second = async () => ["second"];
    expect(await firstFound(async () => ["first"], second, 20)).toEqual(["first"]);
    expect(await firstFound(nothing, second, 20)).toEqual(["second"]);
    expect(await firstFound(() => after(500, ["first"]), second, 5)).toEqual(["second"]);
    expect(await firstFound(outage as () => Promise<string[]>, second, 20)).toEqual(["second"]);
  });

  test("a slow first source still counts when the second finds nothing", async () => {
    expect(await firstFound(() => after(30, ["first"]), nothing, 5)).toEqual(["first"]);
  });

  test("an outage is never an empty answer", async () => {
    expect(await firstFound(nothing, nothing, 20)).toEqual([]);
    await expect(firstFound(outage as () => Promise<string[]>, nothing, 20)).rejects.toThrow("503");
  });
});
