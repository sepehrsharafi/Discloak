import { expect, test } from "vitest";
import { officeKey, uniqueLots } from "./linked-buildings";

const office = (number: string, street: string, zip = "10001") =>
  officeKey({ registrationid: "1", businesshousenumber: number, businessstreetname: street, businesszip: zip });

test("one office compares equal however it was typed", () => {
  expect(office("254", "W 31ST STREET")).toBe(office("254 ", "254 West 31st street"));
});

test("another number, street or ZIP is another office", () => {
  expect(office("25", "WEST 31ST STREET")).not.toBe(office("254", "WEST 31ST STREET"));
  expect(office("254", "EAST 31ST STREET")).not.toBe(office("254", "WEST 31ST STREET"));
  expect(office("254", "WEST 31ST STREET", "10002")).not.toBe(office("254", "WEST 31ST STREET"));
});

test("an incomplete office matches nothing", () => {
  expect(officeKey({ registrationid: "1", businesshousenumber: "254", businesszip: "10001" })).toBeNull();
});

test("each lot counts once, and the searched lot not at all", () => {
  const lots = ["3001747501", "1000010001", "1000010001"].map((lotId) => ({ lotId }));
  expect(uniqueLots(lots, "3001747501")).toEqual([{ lotId: "1000010001" }]);
});
