"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import type { City, LatLon, Place } from "@/cities/types";
import { Icon } from "@/components/icon";
import { YouDot } from "@/components/you-dot";
import { AddressSearch } from "@/features/explore/address-search";
import { CityPicker } from "@/features/explore/city-picker";
import { site } from "@/site.config";
import { type Cloak, type CloakColors, createCloak } from "./cloak";
import type { Point } from "./guide";

const colors: CloakColors = { shade: [0.07, 0.06, 0.62], tint: [0.3, 0.38, 1] };

const headline = ["See what's coming", "to your street, and", "who's behind it."];

type Props = {
  city: City;
  onCity: (city: City) => void;
  /** Called once the photos are there, or will not come. */
  onSettled: () => void;
  /** Called with an address someone is about to choose, so the map can get ready for it. */
  onAim: (place: LatLon | null) => void;
  /** Receives where on the screen it starts, and the address. Without one, someone only wants to see the map. */
  onLeave: (from: Point, place?: Place) => void;
  /** Whether someone is on the way to the map. The words are gone then, and only the city is left. */
  leaving: boolean;
  /** Where the cloak opens, once the map behind it is ready. */
  opensAt?: Point;
  onOpened: () => void;
};

export function Start({ city, onCity, onSettled, onAim, onLeave, leaving, opensAt, onOpened }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const cloak = useRef<Cloak>(null);
  const still = useReducedMotion() ?? false;

  useEffect(() => {
    const created = createCloak(stage.current!, colors, still);
    cloak.current = created;
    let left = false;
    (created?.loaded ?? Promise.resolve()).then(() => !left && onSettled());
    const wipe = (event: PointerEvent) => created?.wipeTo({ x: event.clientX, y: event.clientY });
    window.addEventListener("pointermove", wipe);
    return () => {
      left = true;
      window.removeEventListener("pointermove", wipe);
      created?.destroy();
      cloak.current = null;
    };
  }, [still, onSettled]);

  useEffect(() => {
    if (leaving) cloak.current?.close();
  }, [leaving]);

  useEffect(() => {
    if (!opensAt) return;
    const opening = cloak.current?.open(opensAt) ?? Promise.resolve();
    opening.then(onOpened);
  }, [opensAt, onOpened]);

  const choose = (place: Place) => onLeave(middleOf(field.current!.querySelector("label > span")!), place);

  return (
    <div className={opensAt ? "pointer-events-none fixed inset-0" : "fixed inset-0 overflow-hidden bg-cloak"}>
      <div ref={stage} aria-hidden className="absolute inset-0" />

      <motion.main
        inert={leaving}
        animate={{ opacity: leaving ? 0 : 1 }}
        transition={{ duration: 0.35 }}
        className="relative flex h-full flex-col p-6 text-white md:p-10 lg:p-14"
      >
        <p className="font-display text-title">{site.name}</p>

        <div className="my-auto max-w-5xl">
          <h1 className="font-display text-hero">
            <span className="sr-only">{site.tagline}</span>
            {headline.map((line, index) => (
              // Plain CSS, so the words are there before any JavaScript is.
              <span
                key={line}
                aria-hidden
                className="block whitespace-nowrap [font-stretch:118%] motion-safe:animate-widen"
                style={{ animationDelay: `${0.15 + index * 0.12}s` }}
              >
                {line}
              </span>
            ))}
          </h1>

          <div className="mt-8 flex max-w-3xl flex-col gap-3 text-ink md:mt-12 md:flex-row motion-safe:animate-rise [animation-delay:0.6s]">
            <CityPicker
              value={city}
              onChange={onCity}
              className="h-12 w-fit bg-surface px-5 shadow-2xl shadow-midnight/30 md:h-18 md:px-7 md:text-lead md:font-medium"
            />
            <div ref={field} className="flex-1">
              <AddressSearch key={city.id} city={city} large mark={<YouDot />} onChoose={choose} />
            </div>
          </div>

          <Examples places={city.examples} onAim={onAim} onChoose={choose} />
          <button
            type="button"
            onPointerEnter={() => onAim(null)}
            onFocus={() => onAim(null)}
            onClick={(event) => onLeave(middleOf(event.currentTarget))}
            className="mt-6 inline-flex h-12 items-center gap-2.5 rounded-full bg-white/15 pr-5 pl-4 font-semibold inset-ring inset-ring-white/40 backdrop-blur-md transition-colors hover:bg-white/25"
          >
            <Icon name="map" />
            Open the map of {city.name}
          </button>
        </div>

        <p className="text-white">
          The blue city is New York in 1924. Move across it to uncover today.
        </p>
      </motion.main>
    </div>
  );
}

function middleOf(element: Element): Point {
  const { x, y, width, height } = element.getBoundingClientRect();
  return { x: x + width / 2, y: y + height / 2 };
}

type ExamplesProps = { places: Place[]; onAim: (place: Place) => void; onChoose: (place: Place) => void };

function Examples({ places, onAim, onChoose }: ExamplesProps) {
  return (
    <p className="mt-5 text-white">
      Or try{" "}
      {places.map((place, index) => (
        <span key={place.label}>
          {index > 0 && (index === places.length - 1 ? " or " : ", ")}
          <button
            type="button"
            aria-label={`${place.label}, ${place.district}`}
            onPointerEnter={() => onAim(place)}
            onFocus={() => onAim(place)}
            onClick={() => onChoose(place)}
            className="font-medium underline decoration-white/50 decoration-2 underline-offset-4 transition-colors hover:decoration-white"
          >
            {place.label}
          </button>
        </span>
      ))}
    </p>
  );
}
