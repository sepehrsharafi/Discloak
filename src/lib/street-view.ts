import type { LatLon } from "@/cities/types";

/**
 * Opens Google Street View at the closest photo to a place. Google picks the direction.
 * Only a link: Google does not allow its photos next to a map that is not its own.
 */
export const streetViewHref = ({ lat, lon }: LatLon) =>
  `https://www.google.com/maps/@?${new URLSearchParams({ api: "1", map_action: "pano", viewpoint: `${lat},${lon}` })}`;
