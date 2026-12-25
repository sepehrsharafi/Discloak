"use client";

import { motion, useMotionValue, usePresence, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { defaultCity } from "@/cities";
import type { City, Place } from "@/cities/types";
import { YouDot } from "@/components/you-dot";
import { AddressSearch } from "@/features/explore/address-search";
import { CityPicker } from "@/features/explore/city-picker";
import { AerialPhotos } from "@/features/map/aerial-photos";
import { useMap } from "@/features/map/map-context";
import { site } from "@/site.config";
import { type Cloak, type CloakColors, createCloak } from "./cloak";
import type { Point } from "./guide";

const colors: CloakColors = { shade: [0.07, 0.06, 0.62], tint: [0.3, 0.38, 1] };

const headline = ["See what's coming", "to your street, and", "who's behind it."];

type Props = {
  city: City;
  onCity: (city: City) => void;
  /** Receives where on the screen the journey starts, and how the photo stands. */
  onChoose: (place: Place, from: Point, camera: ReturnType<Cloak["camera"]> | undefined) => void;
};

export function Start({ city, onCity, onChoose }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const cloak = useRef<Cloak>(null);
  const still = useReducedMotion() ?? false;
  const map = useMap();
  const [isFirstScreen] = useState(map === null);
  const [present, leave] = usePresence();
  const today = useMotionValue(defaultCity.photoYears.length - 1);

  useEffect(() => {
    const created = createCloak(stage.current!, colors, still);
    cloak.current = created;
    const wipe = (event: PointerEvent) => created?.wipeTo({ x: event.clientX, y: event.clientY });
    window.addEventListener("pointermove", wipe);
    return () => {
      window.removeEventListener("pointermove", wipe);
      created?.destroy();
      cloak.current = null;
    };
  }, [still]);

  // A new map waits right behind the photo, so its own photos of that place are there when it opens.
  useEffect(() => {
    const camera = cloak.current?.camera();
    if (isFirstScreen && camera) map?.jumpTo(camera);
  }, [map, isFirstScreen]);

  useEffect(() => {
    if (present) return;
    const opening = cloak.current?.open(startingPoint(field.current!)) ?? Promise.resolve();
    opening.then(leave);
  }, [present, leave]);

  function choose(place: Place) {
    onChoose(place, startingPoint(field.current!), cloak.current?.camera());
  }

  return (
    <div className={present ? "fixed inset-0 overflow-hidden bg-cloak" : "pointer-events-none fixed inset-0"}>
      <div ref={stage} aria-hidden className="absolute inset-0" />
      {/* Waits behind the cloak, so opening it reveals the map mid-flight. */}
      <AerialPhotos years={defaultCity.photoYears} position={today} visible />

      <motion.main
        animate={{ opacity: present ? 1 : 0 }}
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

          <Examples places={city.examples} onChoose={choose} />
        </div>

        <p className="text-white">
          The blue city is New York in 1924. Move across it to uncover today.
        </p>
      </motion.main>
    </div>
  );
}

/** The middle of the pink dot in the search field. */
function startingPoint(field: HTMLElement): Point {
  const dot = field.querySelector("label > span")!.getBoundingClientRect();
  return { x: dot.x + dot.width / 2, y: dot.y + dot.height / 2 };
}

function Examples({ places, onChoose }: { places: Place[]; onChoose: (place: Place) => void }) {
  return (
    <p className="mt-5 text-white">
      Or try{" "}
      {places.map((place, index) => (
        <span key={place.label}>
          {index > 0 && (index === places.length - 1 ? " or " : ", ")}
          <button
            type="button"
            aria-label={`${place.label}, ${place.district}`}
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
