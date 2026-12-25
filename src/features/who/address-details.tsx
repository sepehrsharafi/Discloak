"use client";

import type { ReactNode } from "react";
import type { City, Place } from "@/cities/types";
import { Details } from "@/features/explore/details";
import { LivePhoto } from "@/features/photo/live-photo";
import { StreetViewLink } from "@/features/photo/street-view-link";

type Props = {
  city: City;
  place: Place;
  /** Whether it is certain that nothing is planned here. */
  isQuiet: boolean;
  onClose: () => void;
  children: ReactNode;
};

/** The searched address itself: what it looks like, and who is behind it. */
export function AddressDetails({ city, place, isQuiet, onClose, children }: Props) {
  const { label, district, lat, lon } = place;
  return (
    <Details title={label} subtitle={district} onClose={onClose} backLabel="Back to overview">
      {isQuiet && <p className="rounded-2xl bg-wash p-4 font-medium">Nothing is being built, torn down or converted at this address.</p>}
      <LivePhoto city={city.id} address={label} lat={lat} lon={lon} />
      <StreetViewLink lat={lat} lon={lon} className="w-full" />
      {children}
    </Details>
  );
}
