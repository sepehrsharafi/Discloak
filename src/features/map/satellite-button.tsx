"use client";

import type { AerialPhoto, LatLon } from "@/cities/types";
import { PhotoGlimpse } from "./photo-glimpse";

type Props = {
  photo: AerialPhoto;
  place: LatLon;
  on: boolean;
  onChange: (on: boolean) => void;
};

/** Swaps the drawn map for the newest aerial photo, and back. Everything on top stays. */
export function SatelliteButton({ photo, place, on, onChange }: Props) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onChange(!on)}
      className="glass pointer-events-auto flex h-14 items-center gap-3 rounded-full pr-6 pl-2 font-semibold"
    >
      {on ? (
        <span aria-hidden className="grid size-10 shrink-0 grid-cols-2 gap-0.5 overflow-hidden rounded-full bg-white">
          <span className="bg-line" />
          <span className="bg-line" />
          <span className="bg-line" />
          <span className="bg-rise/40" />
        </span>
      ) : (
        <PhotoGlimpse photo={photo} place={place} />
      )}
      {on ? "Map" : "Satellite"}
    </button>
  );
}
