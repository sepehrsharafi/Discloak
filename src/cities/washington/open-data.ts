const CITY_MAPS = "https://maps2.dcgis.dc.gov/dcgis/rest/services";

/** One layer per year, found by its name. */
export const PERMITS = `${CITY_MAPS}/FEEDS/DCRA/MapServer`;
export const ADDRESSES = `${CITY_MAPS}/DCGIS_DATA/Location_WebMercator/MapServer/0`;
/** Large projects, listed by the Washington DC Economic Partnership. */
export const DEVELOPMENTS = `${CITY_MAPS}/DCGIS_DATA/Property_and_Land_WebMercator/MapServer/74`;
/** Handed out when a building can be used. */
export const CERTIFICATES = `${CITY_MAPS}/DCGIS_DATA/Property_and_Land_WebMercator/MapServer/10`;
export const PROPERTIES = `${CITY_MAPS}/DCGIS_DATA/Property_and_Land_WebMercator/MapServer/40`;
export const NEIGHBORHOODS = `${CITY_MAPS}/DCGIS_DATA/Administrative_Other_Boundaries_WebMercator/MapServer/17`;

/** The city writes a lot as "0187S   0800", with room for a suffix. In a web address it is "0187S-0800". */
export const lotIdOf = (recorded?: string | null) => recorded?.split(",")[0].trim().replace(/\s+/, "-") || undefined;

/** The way back, or nothing for anything that is no lot. */
export function recordedLot(lotId: string) {
  const [, square, lot] = lotId.match(/^([A-Z0-9]{4,8})-(\d{4})$/) ?? [];
  return square && square.padEnd(8) + lot;
}
