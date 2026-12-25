import type { LatLon } from "@/cities/types";
import { button } from "@/components/button";
import { Icon } from "@/components/icon";
import { streetViewHref } from "@/lib/street-view";

/** For the many buildings without a photo of their own, and a look around at the others. */
export function StreetViewLink({ lat, lon, className }: LatLon & { className?: string }) {
  return (
    <a href={streetViewHref({ lat, lon })} target="_blank" rel="noreferrer" className={button("secondary", className)}>
      <Icon name="street" />
      See it on Street View
    </a>
  );
}
