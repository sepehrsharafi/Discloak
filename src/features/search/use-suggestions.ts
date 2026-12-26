"use client";

import { useEffect, useEffectEvent, useState } from "react";
import type { City, Place } from "@/cities/types";

/** Milliseconds. The streets come from memory, the houses from the city's own server, which deserves a longer pause. */
const STREETS_PAUSE = 30;
const HOUSES_PAUSE = 130;
/** Streets take the place of an earlier answer only when the next one takes longer than this. Otherwise the list would flicker. */
const LONG_WAIT = 450;
const MAX_CHOICES = 5;
const SHORTEST = 3;

export type Suggestions = {
  /** What was typed for these. */
  query: string;
  places: Place[];
  failed: boolean;
  /** False while only the streets are there. */
  complete: boolean;
};

const nothing: Suggestions = { query: "", places: [], failed: false, complete: true };

/** Answers of this visit, so taking back a letter costs nothing. */
const known = new Map<string, Place[]>();

/** Asks our own server, which knows where each city keeps its addresses. */
async function ask(city: City, what: "streets" | "search", query: string, signal?: AbortSignal): Promise<Place[]> {
  const url = `/api/${city.id}/${what}?${new URLSearchParams({ q: query })}`;
  const answer = known.get(url);
  if (answer) return answer;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Address search answered ${response.status}`);
  const places = ((await response.json()) as Place[]).slice(0, MAX_CHOICES);
  // Without a house, a city may only have been too slow. The next try can go better.
  if (what === "streets" || places.some(({ isStreet }) => !isStreet)) known.set(url, places);
  return places;
}

/** Has the server load the streets of a city as soon as someone is about to type. */
export function warmUp(city: City) {
  ask(city, "streets", "street").catch(() => {});
}

/** What may be meant so far: the streets at once, the houses as soon as they are found. */
export function useSuggestions(city: City, query: string, onSettled: (suggestions: Suggestions) => void) {
  const [answer, setAnswer] = useState<{ city: City; latest: Suggestions }>({ city, latest: nothing });
  // What was found in another city says nothing about this one.
  const latest = answer.city === city ? answer.latest : nothing;
  const settle = useEffectEvent(onSettled);

  useEffect(() => {
    if (query.length < SHORTEST) return;
    const controller = new AbortController();
    const { signal } = controller;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (action: () => void, wait: number) => timers.add(setTimeout(action, wait));

    function finish(places: Place[], failed: boolean) {
      if (signal.aborted) return;
      controller.abort();
      const found = { query, places, failed, complete: true };
      setAnswer({ city, latest: found });
      settle(found);
    }
    function showStreets(places: Place[], isLate: boolean) {
      if (signal.aborted || places.length === 0) return;
      setAnswer((shown) =>
        isLate || shown.city !== city || !shown.latest.complete || shown.latest.places.length === 0
          ? { city, latest: { query, places, failed: false, complete: false } }
          : shown,
      );
    }

    later(() => {
      const streets = ask(city, "streets", query, signal);
      streets.then((places) => {
        showStreets(places, false);
        if (!signal.aborted) later(() => showStreets(places, true), LONG_WAIT);
      }, () => {});
    }, STREETS_PAUSE);
    later(() => {
      ask(city, "search", query, signal).then((places) => finish(places, false), () => finish([], true));
    }, HOUSES_PAUSE);

    return () => {
      controller.abort();
      timers.forEach(clearTimeout);
    };
  }, [city, query]);

  if (query.length < SHORTEST) return null;
  // Earlier results stay up while the next ones load, so the list never blinks.
  return { ...latest, settled: latest.query === query && latest.complete };
}
