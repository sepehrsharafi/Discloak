import type { Postcode } from "../united-kingdom/postcodes";

export const bounds = { south: 51.39, west: -2.73, north: 51.55, east: -2.51 };

/** Bristol has no boroughs. */
export const districtOf = ({ admin_district }: Postcode) => (admin_district === "Bristol, City of" ? "Bristol" : undefined);
