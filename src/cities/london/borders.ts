import type { LatLon } from "../types";
import type { Postcode } from "../united-kingdom/postcodes";

/** Greater London, from Hillingdon to Havering and from Croydon to Enfield. */
export const bounds = { south: 51.28, west: -0.52, north: 51.7, east: 0.34 };

/** Some boroughs send numbers, some send text. */
export type Centroid = { lat: number | string; lon: number | string };

/** Applications without a location carry one far out at sea. */
export function pointOf(centroid: Centroid | null | undefined): LatLon | undefined {
  const [lat, lon] = [Number(centroid?.lat), Number(centroid?.lon)];
  const inside = lat > bounds.south && lat < bounds.north && lon > bounds.west && lon < bounds.east;
  return inside ? { lat, lon } : undefined;
}

/** The same rule as a filter for the datahub. */
export const insideLondon = {
  geo_bounding_box: {
    centroid: {
      top_left: { lat: bounds.north, lon: bounds.west },
      bottom_right: { lat: bounds.south, lon: bounds.east },
    },
  },
};

/** The borough. */
export const districtOf = ({ region, admin_district }: Postcode) => (region === "London" ? admin_district : undefined);
