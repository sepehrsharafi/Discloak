"use client";

import { useRef } from "react";
import type { City, LatLon, Place } from "@/cities/types";
import { Icon } from "@/components/icon";
import { YouDot } from "@/components/you-dot";
import { AddressSearch } from "@/features/search/address-search";
import { CityPicker } from "@/features/search/city-picker";
import type { Point } from "@/lib/journey";

type Props = {
  city: City;
  onCity: (city: City) => void;
  onAim: (place: LatLon | null) => void;
  onLeave: (from: Point, place?: Place) => void;
};

/** Everything there is to do on the start screen, in one piece: an address, its city, or just the map. */
export function SearchBar({ city, onCity, onAim, onLeave }: Props) {
  const field = useRef<HTMLDivElement>(null);
  const choose = (place: Place) => onLeave(middleOf(field.current!.querySelector("label > span")!), place);

  return (
    <div className="relative rounded-3xl bg-surface text-ink shadow-2xl shadow-midnight/30 has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-offset-3 has-[input:focus-visible]:outline-white md:flex md:h-16 md:items-center md:pr-2.5">
      <div ref={field} className="min-w-0 md:flex-1">
        <AddressSearch
          city={city}
          standing
          mark={<YouDot />}
          examples={city.examples}
          onAim={onAim}
          onChoose={choose}
        />
      </div>
      <div className="flex flex-col gap-2 border-t border-line p-2 md:flex-row md:items-center md:border-0 md:p-0">
        <CityPicker
          value={city}
          onChange={onCity}
          className="h-12 justify-between gap-2 rounded-2xl px-4 whitespace-nowrap transition-colors hover:bg-wash md:h-11 md:px-3"
        />
        <button
          type="button"
          aria-label={`Open the map of ${city.name}`}
          onPointerEnter={() => onAim(null)}
          onFocus={() => onAim(null)}
          onClick={(event) => onLeave(middleOf(event.currentTarget))}
          className="group flex h-12 items-center justify-between gap-3 rounded-2xl bg-ink px-5 font-semibold whitespace-nowrap text-surface md:h-11"
        >
          Open the map
          <Icon name="go" className="size-4 transition-transform duration-300 ease-glide group-hover:translate-x-1" />
        </button>
      </div>
    </div>
  );
}

function middleOf(element: Element): Point {
  const { x, y, width, height } = element.getBoundingClientRect();
  return { x: x + width / 2, y: y + height / 2 };
}
