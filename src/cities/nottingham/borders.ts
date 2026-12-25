import type { Postcode } from "../united-kingdom/postcodes";

export const bounds = { south: 52.88, west: -1.26, north: 53.03, east: -1.08 };

/** Nottingham has no boroughs. */
export const districtOf = ({ admin_district }: Postcode) => (admin_district === "Nottingham" ? "Nottingham" : undefined);
