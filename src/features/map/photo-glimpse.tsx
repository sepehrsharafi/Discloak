import type { AerialPhoto, LatLon } from "@/cities/types";
import { tileAt } from "@/lib/tiles";

/** A round glimpse of an aerial photo of this very spot. */
export function PhotoGlimpse({ photo, place }: { photo: AerialPhoto; place: LatLon }) {
  const zoom = Math.min(16, photo.maxZoom);
  return (
    <span
      aria-hidden
      style={{ backgroundImage: `url("${tileAt(photo.tileUrl, zoom, place)}")` }}
      className="block size-10 shrink-0 rounded-full bg-wash bg-cover"
    />
  );
}
