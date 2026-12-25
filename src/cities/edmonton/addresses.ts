/** Everybody calls 82 Avenue "Whyte Ave". The city's address list only has the number. */
export const officialStreet = (typed: string) => typed.replace(/\bwhyte\b(?: a[venu]*\b)?/i, "82 Avenue");

/**
 * "B1, 9502 - 86 STREET NW" is a building at 9502 86 Street, and "10991G - 72
 * AVENUE NW" the garden suite behind 10991 72 Avenue. Both belong to that site.
 */
export function siteAddress(address = "") {
  const [, houseNumber, street] = address.match(/(?:^|,)\s*(\d+)[A-Z]?\s*(?:-\s*|\s)(\S.*)$/i) ?? [];
  return houseNumber ? `${houseNumber} ${street.replace(/\s+/g, " ").trim().toUpperCase()}` : "";
}
