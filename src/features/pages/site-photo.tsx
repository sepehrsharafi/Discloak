"use client";

import type { LatLon } from "@/cities/types";
import { PhotoFigure } from "@/features/photo/photo-figure";
import { StreetViewLink } from "@/features/photo/street-view-link";
import { usePhoto } from "@/features/photo/use-photo";
import { PageSection } from "./page-shell";

/** The address from the street: a photo on the few pages that have one, and the way to Street View. Loads in the browser, so no page waits for it. */
export function SitePhoto(place: LatLon & { city: string; address: string }) {
  const photo = usePhoto(place);
  return (
    <PageSection title="At street level">
      {photo && (
        <div className="mb-5 max-w-xl">
          <PhotoFigure photo={photo} address={place.address} />
        </div>
      )}
      <StreetViewLink lat={place.lat} lon={place.lon} />
    </PageSection>
  );
}
