import { titleCase } from "./text";

const NUMBERED_STREET = /\b(\d+) (?=(?:street|avenue|road|place|drive|lane|court|terrace)\b)/gi;

function ordinal(number: string) {
  const [tens, ones] = [Number(number) % 100, Number(number) % 10];
  if (tens >= 11 && tens <= 13) return `${number}th`;
  return number + (["th", "st", "nd", "rd"][ones] ?? "th");
}

/** City records write "46" and "3 AVENUE". People write "46 3rd Avenue". */
export function streetAddress(houseNumber: string | undefined, street: string) {
  const named = street.replace(NUMBERED_STREET, (_, number: string) => `${ordinal(number)} `);
  return titleCase(`${houseNumber ?? ""} ${named}`);
}

/** The same, for records that keep both in one field. */
export function addressFromLine(line: string) {
  const [, houseNumber, street] = line.trim().match(/^(\d[\dA-Z-]*)\s+(.+)$/i) ?? [];
  return streetAddress(houseNumber, street ?? line);
}
