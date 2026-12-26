"use client";

import { clsx } from "clsx";
import { Command } from "cmdk";
import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { useSuggestions, type Suggestions, warmUp } from "./use-suggestions";
import type { City, Place } from "@/cities/types";
import { Icon } from "@/components/icon";
import { easeGlide, glide, snap } from "@/lib/motion";
import { readTyped } from "@/streets/street-words";

const keyOf = (place: Place) => `${place.label}, ${place.district}, ${place.lat}`;

/** What to say below the list, or in place of it. */
function explain({ query, places, failed }: Suggestions, city: City) {
  if (failed) return "The address search is not answering. Please try again in a moment.";
  if (places.length === 0) return `No street in ${city.name} matches that.`;
  if (!places.every(({ isStreet }) => isStreet)) return null;
  const [{ number }] = readTyped(query);
  return number ? `Number ${number} did not turn up, but you can go to the street.` : "Add a house number to find one building.";
}

/** Over the start screen the menu is a piece of its own, which fades in and out as a whole. */
const floatingMenu = {
  initial: { opacity: 0, y: 10, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: 6, scale: 0.985 },
  transition: { duration: 0.2, ease: easeGlide },
};
/** Everywhere else it is a part of the field, which grows. */
const unfoldingMenu = {
  initial: { height: 0, opacity: 0 },
  animate: { height: "auto", opacity: 1 },
  exit: { height: 0, opacity: 0 },
  transition: { ...glide, opacity: { duration: 0.12 } },
};

type Props = {
  city: City;
  onChoose: (place: Place) => void;
  /** What stands in front of the text. */
  mark: ReactNode;
  initialText?: string;
  placeholder?: string;
  /** Set in the search bar of the start screen. What it finds lies above the whole bar. */
  standing?: boolean;
  /** Offered while nothing is typed yet. */
  examples?: Place[];
  /** Called with an example someone is about to choose. */
  onAim?: (place: Place) => void;
  /** Set where it lies on the map instead of on a panel. */
  floating?: boolean;
  autoFocus?: boolean;
  /** Stands at the end of the field, in place of the magnifying glass. */
  aside?: ReactNode;
};

export function AddressSearch({ city, onChoose, mark, initialText = "", placeholder = "Type an address", standing = false, examples = [], onAim, floating = false, autoFocus, aside }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(initialText);
  const [open, setOpen] = useState(false);
  /** What the text in the field belongs to. */
  const [subject, setSubject] = useState({ city, initialText });
  if (subject.city !== city || subject.initialText !== initialText) {
    setSubject({ city, initialText });
    // A name that arrives late does not replace what someone is typing by now.
    if (subject.city !== city || !open) {
      setText(initialText);
      setOpen(false);
    }
  }
  const [active, setActive] = useState("");
  /** What was typed when someone pressed Enter before the house was found. */
  const impatient = useRef("");
  const suggestions = useSuggestions(city, open ? text.trim() : "", ({ query, places: [best] }) => {
    // A street is not what they asked for, so they get to see it first.
    if (impatient.current === query && best && !best.isStreet) choose(best);
    impatient.current = "";
  });
  const blank = text.trim() === "";
  const offered = open ? examples : [];
  // The examples stay until there is something better, so the menu never closes in between.
  const found = suggestions && (suggestions.settled || suggestions.places.length > 0);
  const note = suggestions?.settled ? explain(suggestions, city) : null;
  const listed = found ? suggestions.places : offered;
  // One is always ready for the Enter key, also when the list has just changed.
  const [first] = listed;
  const current = listed.some((place) => keyOf(place) === active) || !first ? active : keyOf(first);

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
      value={current}
      onValueChange={(value) => {
        setActive(value);
        const example = offered.find((place) => keyOf(place) === value);
        if (example) onAim?.(example);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
        if (event.key !== "Enter" || blank) return;
        // What is on the list may still belong to fewer letters, or be the street while the house is on its way.
        const isOnItsWay = !suggestions?.settled && (suggestions?.query !== text.trim() || readTyped(text)[0].number);
        if (!isOnItsWay) return;
        event.preventDefault();
        impatient.current = text.trim();
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      className={standing ? "h-14 md:h-16" : "relative z-20 h-12"}
    >
      <div
        className={clsx(
          !standing && "absolute inset-x-0 top-0 overflow-hidden rounded-3xl",
          !standing && (floating ? "bg-surface shadow-lg shadow-midnight/20" : "bg-wash"),
          !standing && "has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-pink",
        )}
      >
        <div className="flex items-center">
        <label className={clsx("flex min-w-0 flex-1 items-center", standing ? "h-14 gap-3 px-6 md:h-16" : clsx("h-12 gap-3 pl-4", aside ? "pr-3" : "pr-4"))}>
          {mark}
          <Command.Input
            ref={input}
            value={text}
            autoFocus={autoFocus}
            placeholder={placeholder}
            onFocus={(event) => {
              setOpen(true);
              warmUp(city);
              event.currentTarget.select();
            }}
            onValueChange={(value) => {
              setText(value);
              setOpen(true);
            }}
            className={clsx(
              "min-w-0 flex-1 bg-transparent outline-none placeholder:text-quiet",
              // Below 16 pixels, an iPhone zooms in on whatever is typed.
              standing ? "font-medium max-md:text-[1.0625rem]" : "font-semibold max-md:text-[1rem]",
            )}
          />
          {!aside && <Icon name="search" className="size-5 text-quiet" />}
        </label>
        {/* Its keys are its own, and not for the list of addresses. */}
        {aside && <div onKeyDown={(event) => event.stopPropagation()}>{aside}</div>}
        </div>
        <AnimatePresence initial={false}>
          {(listed.length > 0 || suggestions?.settled) && (
            <motion.div
              {...(standing ? floatingMenu : unfoldingMenu)}
              className={clsx(
                standing
                  ? "absolute inset-x-0 bottom-full z-20 mb-2 origin-bottom rounded-3xl bg-surface p-2 shadow-2xl shadow-midnight/30 md:p-3"
                  : "px-2 pb-2",
              )}
            >
              <Command.List
                className={clsx(
                  // On a layer of its own, so the highlight can lie behind all the texts it passes.
                  "isolate max-h-[45dvh] overflow-y-auto rounded-2xl",
                  standing && "h-(--cmdk-list-height) transition-[height] duration-300 ease-glide",
                )}
              >
                {listed.map((place) => (
                  <Command.Item
                    key={keyOf(place)}
                    value={keyOf(place)}
                    onSelect={() => choose(place)}
                    // Keeps the focus in the field, so blur does not close the list first.
                    onMouseDown={(event) => event.preventDefault()}
                    className={clsx("relative flex items-baseline gap-3", standing ? "px-4 py-2.5" : "px-2.5 py-2.5")}
                  >
                    {current === keyOf(place) && (
                      <motion.span
                        layoutId="active-choice"
                        transition={snap}
                        className={clsx("absolute inset-0 -z-10 rounded-2xl", standing || floating ? "bg-wash" : "bg-surface")}
                      />
                    )}
                    <span className="relative font-medium">{place.label}</span>
                    <span className="relative text-small text-quiet">{place.isStreet ? `Street in ${place.district}` : place.district}</span>
                  </Command.Item>
                ))}
                {note && (
                  <p className={clsx("text-quiet", listed.length > 0 ? "px-2.5 pt-1.5 pb-2 text-small" : "px-4 py-3", standing && "px-4")} role="status">
                    {note}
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
