"use client";

import { clsx } from "clsx";
import { Command } from "cmdk";
import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { City, Place } from "@/cities/types";
import { Icon } from "@/components/icon";
import { glide, snap } from "@/lib/motion";

const TYPING_PAUSE = 120;
const MAX_CHOICES = 5;

type Suggestions = { query: string; places: Place[]; failed: boolean };

/** Asks our own server, which knows where each city keeps its addresses. */
async function searchPlaces(city: City, query: string, signal: AbortSignal): Promise<Place[]> {
  const response = await fetch(`/api/${city.id}/search?${new URLSearchParams({ q: query })}`, { signal });
  if (!response.ok) throw new Error(`Address search answered ${response.status}`);
  return response.json();
}

function useSuggestions(city: City, query: string) {
  const [latest, setLatest] = useState<Suggestions>({ query: "", places: [], failed: false });

  useEffect(() => {
    if (query.length < 3) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchPlaces(city, query, controller.signal)
        .then((places) => setLatest({ query, places: places.slice(0, MAX_CHOICES), failed: false }))
        .catch(() => {
          if (!controller.signal.aborted) setLatest({ query, places: [], failed: true });
        });
    }, TYPING_PAUSE);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [city, query]);

  if (query.length < 3) return null;
  // Earlier results stay up while the next ones load, so the list never blinks.
  return { ...latest, settled: latest.query === query };
}

const keyOf = (place: Place) => `${place.label}, ${place.district}, ${place.lat}`;

/** "17 Ave" is the name of a street, not a house on one. */
const NUMBERED_STREET = /^\d+\w*\s+(?:st|street|ave?|avenue)\b/i;

/** Why there is nothing to choose from. */
function explain({ query, failed }: Suggestions, city: City) {
  if (failed) return "The address search is not answering. Please try again in a moment.";
  if (!/\d/.test(query) || NUMBERED_STREET.test(query)) return `Add a house number, like "12 ${query}".`;
  return `No address in ${city.name} matches that.`;
}

type Props = {
  city: City;
  onChoose: (place: Place) => void;
  /** What stands in front of the text. */
  mark: ReactNode;
  initialText?: string;
  placeholder?: string;
  large?: boolean;
  /** Set where it lies on the map instead of on a panel. */
  floating?: boolean;
  autoFocus?: boolean;
  /** Stands at the end of the field, in place of the magnifying glass. */
  aside?: ReactNode;
};

export function AddressSearch({ city, onChoose, mark, initialText = "", placeholder = "Type an address", large = false, floating = false, autoFocus, aside }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(initialText);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("");
  const suggestions = useSuggestions(city, open ? text.trim() : "");

  // The field shows before JavaScript runs. What someone typed by then would be lost otherwise.
  useLayoutEffect(() => {
    const typed = input.current?.value ?? initialText;
    if (typed === initialText) return;
    setText(typed);
    setOpen(true);
    // Only what was there at the start counts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function choose(place: Place) {
    setText(place.label);
    setOpen(false);
    input.current?.blur();
    onChoose(place);
  }

  return (
    <Command
      shouldFilter={false}
      label="Search for an address"
      value={active}
      onValueChange={setActive}
      onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      className={clsx("relative z-20", large ? "h-16 md:h-18" : "h-12")}
    >
      <div
        className={clsx(
          "absolute inset-x-0 top-0 overflow-hidden",
          large ? "rounded-4xl bg-surface shadow-2xl shadow-midnight/30" : "rounded-3xl",
          !large && (floating ? "bg-surface shadow-lg shadow-midnight/20" : "bg-wash"),
          "has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-pink",
        )}
      >
        <div className="flex items-center">
        <label className={clsx("flex min-w-0 flex-1 items-center", large ? "h-16 gap-4 px-6 md:h-18 md:px-7" : "h-12 gap-3 pl-4", !large && (aside ? "pr-3" : "pr-4"))}>
          {mark}
          <Command.Input
            ref={input}
            value={text}
            autoFocus={autoFocus}
            placeholder={placeholder}
            onFocus={(event) => {
              setOpen(true);
              event.currentTarget.select();
            }}
            onValueChange={(value) => {
              setText(value);
              setOpen(true);
            }}
            className={clsx(
              "min-w-0 flex-1 bg-transparent outline-none placeholder:text-quiet",
              // Below 16 pixels, an iPhone zooms in on whatever is typed.
              large ? "text-lead" : "font-semibold max-md:text-[1rem]",
            )}
          />
          {!aside && <Icon name="search" className="size-5 text-quiet" />}
        </label>
        {/* Its keys are its own, and not for the list of addresses. */}
        {aside && <div onKeyDown={(event) => event.stopPropagation()}>{aside}</div>}
        </div>
        <AnimatePresence initial={false}>
          {suggestions && (suggestions.places.length > 0 || suggestions.settled) && (
            <motion.div
              initial={{ height: 0 }}
              animate={{ height: "auto" }}
              exit={{ height: 0 }}
              transition={glide}
            >
              <Command.List className={clsx("max-h-[50dvh] overflow-y-auto", large ? "p-3 pt-0" : "p-2 pt-0")}>
                {suggestions.places.map((place) => (
                  <Command.Item
                    key={keyOf(place)}
                    value={keyOf(place)}
                    onSelect={() => choose(place)}
                    // Keeps the focus in the field, so blur does not close the list first.
                    onMouseDown={(event) => event.preventDefault()}
                    className={clsx("relative flex items-baseline gap-3", large ? "px-4 py-3" : "px-2.5 py-2.5")}
                  >
                    {active === keyOf(place) && (
                      <motion.span
                        layoutId="active-choice"
                        transition={snap}
                        className={clsx("absolute inset-0 rounded-2xl", large || floating ? "bg-wash" : "bg-surface")}
                      />
                    )}
                    <span className="relative font-medium">{place.label}</span>
                    <span className="relative text-small text-quiet">{place.district}</span>
                  </Command.Item>
                ))}
                {suggestions.settled && suggestions.places.length === 0 && (
                  <p className="px-4 py-3 text-quiet" role="status">
                    {explain(suggestions, city)}
                  </p>
                )}
              </Command.List>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Command>
  );
}
