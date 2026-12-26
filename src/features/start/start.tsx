"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { defaultCity } from "@/cities";
import type { City, LatLon, Place } from "@/cities/types";
import { Icon } from "@/components/icon";
import { site } from "@/site.config";
import { type Cloak, type CloakColors, createCloak } from "./cloak";
import type { Point } from "@/lib/journey";
import { hasStories, storiesOf } from "./stories";
import { SearchBar } from "./search-bar";
import { StoryLabel } from "./story-label";
import { useTelling } from "./use-telling";

const colors: CloakColors = { shade: [0.07, 0.06, 0.62], tint: [0.3, 0.38, 1] };

const headline = ["See what’s coming", "to your street, and", "who’s behind it."];

type Props = {
  city: City;
  onCity: (city: City) => void;
  /** Called once the photos are there, or will not come. */
  onSettled: () => void;
  /** Called with an address someone is about to choose, so the map can get ready for it. */
  onAim: (place: LatLon | null) => void;
  /** Receives where on the screen it starts, and the address. Without one, someone only wants to see the map. The address can be in another city than the one someone picked. */
  onLeave: (from: Point, place?: Place, elsewhere?: City) => void;
  /** Whether someone is on the way to the map. The words are gone then, and only the city is left. */
  leaving: boolean;
  /** Where the cloak opens, once the map behind it is ready. */
  opensAt?: Point;
  onOpened: () => void;
};

export function Start({ city, onCity, onSettled, onAim, onLeave, leaving, opensAt, onOpened }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const name = useRef<HTMLParagraphElement>(null);
  const words = useRef<HTMLHeadingElement>(null);
  const cloak = useRef<Cloak>(null);
  /** Where on the screen the building site of the story is. */
  const [place, setPlace] = useState<Point>({ x: 0, y: 0 });
  const still = useReducedMotion() ?? false;
  /** Counts how often the browser took the graphics card away, which it does to pages nobody looks at. */
  const [losses, setLosses] = useState(0);

  useEffect(() => {
    const created = createCloak(stage.current!, { colors, still, onPlace: setPlace, onLost: () => setLosses((count) => count + 1) });
    cloak.current = created;
    const measured = new ResizeObserver(() =>
      created?.setWords(name.current!.getBoundingClientRect(), words.current!.getBoundingClientRect()),
    );
    [stage.current!, words.current!].forEach((element) => measured.observe(element));
    return () => {
      measured.disconnect();
      created?.destroy();
      cloak.current = null;
    };
  }, [still, losses]);

  const { story, beat, started, playing, setPlaying } = useTelling({ stories: storiesOf(city.id), cloak, losses, still, over: leaving, onReady: onSettled });

  useEffect(() => {
    if (leaving) cloak.current?.close();
  }, [leaving, losses]);

  useEffect(() => {
    if (!opensAt) return;
    const opening = cloak.current?.open(opensAt) ?? Promise.resolve();
    opening.then(onOpened);
  }, [opensAt, onOpened]);

  return (
    <div className={opensAt ? "pointer-events-none fixed inset-0" : "fixed inset-0 overflow-hidden bg-cloak"}>
      <div ref={stage} aria-hidden className="absolute inset-0" />

      <motion.main inert={leaving} animate={{ opacity: leaving ? 0 : 1 }} transition={{ duration: 0.35 }} className="h-full">
        <div className="relative flex h-full flex-col p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-white md:p-10 [@media(max-height:340px)]:overflow-y-auto">
          {/* Leaves room for the pause button. */}
          <div className="flex items-start justify-between gap-6 pr-15 md:pr-16">
            <p ref={name} className="w-fit pt-1.5 font-display text-title max-md:px-2">
              {site.name}
            </p>
            <nav aria-label="More pages" className="flex h-11 items-center gap-5 font-semibold md:-mt-2">
              <Link href="/cities">Cities</Link>
              <Link href="/about">About</Link>
            </nav>
          </div>

          <h1 ref={words} className="mt-auto w-fit font-accent text-hero max-md:px-2">
            <span className="sr-only">{site.tagline}</span>
            {headline.map((line, index) => (
              // Plain CSS, so the words are there before any JavaScript is.
              <span
                key={line}
                aria-hidden
                className="block whitespace-nowrap motion-safe:animate-line"
                style={{ animationDelay: `${0.15 + index * 0.12}s` }}
              >
                {line}
              </span>
            ))}
          </h1>

          <div className="relative z-10 mt-5 max-w-2xl motion-safe:animate-rise [animation-delay:0.6s] md:mt-8">
            <SearchBar city={city} onCity={onCity} onAim={onAim} onLeave={onLeave} />
          </div>
        </div>

        <AnimatePresence>
          {beat !== "none" && (
            <StoryLabel
              key={story.place.label}
              story={story}
              behind={beat === "behind"}
              at={place}
              onOpen={() => onLeave(place, story.place, hasStories(city.id) ? city : defaultCity)}
            />
          )}
        </AnimatePresence>
        {started && (
          <button
            type="button"
            aria-label={playing ? "Pause the stories" : "Play the stories"}
            onClick={() => setPlaying(!playing)}
            className="absolute top-4 right-4 flex size-11 items-center justify-center rounded-full bg-midnight/55 text-white backdrop-blur-md transition-colors hover:bg-midnight motion-safe:animate-appear md:top-8 md:right-10"
          >
            <Icon name={playing ? "pause" : "play"} className="size-4" />
          </button>
        )}
      </motion.main>
    </div>
  );
}
