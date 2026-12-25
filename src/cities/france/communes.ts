import type { LatLon } from "../types";

/** One of the three French cities that are split into arrondissements. */
export type Commune = {
  id: "paris" | "lyon" | "marseille";
  name: string;
  /** The city's official number. */
  code: string;
  department: string;
  /** Each arrondissement has a number of its own: 75101 is the first of Paris. */
  districts: { first: number; count: number };
  /** Outlines of the neighborhoods. */
  quarters: string;
};

export const communes: Record<Commune["id"], Commune> = {
  paris: {
    id: "paris",
    name: "Paris",
    code: "75056",
    department: "75",
    districts: { first: 75101, count: 20 },
    quarters: "https://opendata.paris.fr/api/explore/v2.1/catalog/datasets/quartier_paris/exports/geojson",
  },
  lyon: {
    id: "lyon",
    name: "Lyon",
    code: "69123",
    department: "69",
    districts: { first: 69381, count: 9 },
    quarters:
      "https://data.grandlyon.com/geoserver/metropole-de-lyon/ows?SERVICE=WFS&VERSION=2.0.0&request=GetFeature" +
      "&typename=metropole-de-lyon:adr_voie_lieu.adrquartier&outputFormat=application/json&SRSNAME=EPSG:4326",
  },
  marseille: {
    id: "marseille",
    name: "Marseille",
    code: "13055",
    department: "13",
    districts: { first: 13201, count: 16 },
    quarters:
      "https://static.data.gouv.fr/resources/quartiers-de-marseille-1/20260722-092916/quartiers-marseille.geojson",
  },
};

export const districtCodes = ({ districts: { first, count } }: Commune) =>
  Array.from({ length: count }, (_, index) => String(first + index));

const ordinal = (number: number) => (number === 1 ? "1er" : `${number}e`);

/** "75111" becomes "11e arrondissement". */
export function districtName({ districts: { first, count } }: Commune, code: string) {
  const number = Number(code) - first + 1;
  return number >= 1 && number <= count ? `${ordinal(number)} arrondissement` : null;
}

/** "75011", "69003" and "13008" end in the number of the arrondissement. */
export function districtFromPostcode(commune: Commune, postcode: string) {
  const { first, count } = commune.districts;
  // One arrondissement of Paris has two postcodes: 75016 and 75116.
  const number = Number(postcode.slice(3));
  return postcode.startsWith(commune.department) && number >= 1 && number <= count ? String(first + number - 1) : null;
}

/** Parcel numbers start with the arrondissement: "75104000AM0008". */
export const isLotId = (commune: Commune, lotId: string) =>
  /^\d{8}[0-9A-Z]{2}\d{4}$/.test(lotId) && districtName(commune, lotId.slice(0, 5)) !== null;

/** Sections and numbers come without their zeros: "A" and "66". */
export function lotIdFromParts(district: string, prefix: string, section: string, number: string) {
  if (!/^[0-9A-Z]{1,2}$/.test(section) || !/^\d{1,4}$/.test(number)) return null;
  return `${district}${prefix}${section.padStart(2, "0")}${number.padStart(4, "0")}`;
}

export const roundPoint = ({ lat, lon }: LatLon) => ({ lat: Number(lat.toFixed(6)), lon: Number(lon.toFixed(6)) });
