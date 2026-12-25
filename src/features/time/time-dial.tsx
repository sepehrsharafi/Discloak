"use client";

import { clsx } from "clsx";
import { animate, AnimatePresence, motion, type MotionValue, useMotionValueEvent, useTransform } from "motion/react";
import { useState } from "react";
import type { LatLon, PhotoYear } from "@/cities/types";
import { button } from "@/components/button";
import { Icon } from "@/components/icon";
import { RollingNumber } from "@/components/rolling-number";
import { PhotoGlimpse } from "@/features/map/photo-glimpse";
import { glide, snap } from "@/lib/motion";

type Props = {
  years: PhotoYear[];
  place: LatLon;
  /** Counted in photos: 1.5 is halfway between the second and the third. */
  position: MotionValue<number>;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  /** Called with the year the slider comes to rest on. */
  onSettle: (year: number) => void;
};

/** A button that unfolds into a slider across a hundred years of aerial photos. */
export function TimeDial({ years, place, position, open, onOpen, onClose, onSettle }: Props) {
  return (
    <motion.div
      layout
      transition={glide}
      style={{ borderRadius: 32 }}
      className={clsx("pointer-events-auto glass", open ? "w-full max-w-4xl" : "w-fit")}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {open ? (
          <motion.div
            key="dial"
            layout="position"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.2, delay: 0.05 } }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            className="flex items-center gap-8 py-1 pr-8 pl-2.5 md:gap-12 md:pr-10"
          >
            <button
              type="button"
              onClick={onClose}
              className={button("primary", "shrink-0 max-md:w-11 max-md:px-0")}
            >
              <Icon name="close" className="size-4" />
              <span className="max-md:sr-only">Back to map</span>
            </button>
            <YearTrack years={years} position={position} onSettle={onSettle} />
          </motion.div>
        ) : (
          <motion.button
            key="button"
            layout="position"
            type="button"
            onClick={onOpen}
            exit={{ opacity: 0 }}
            className="flex h-14 items-center gap-3 rounded-full pr-6 pl-2 text-left"
          >
            <PhotoGlimpse photo={years[0]} place={place} />
            <span>
              <span className="block font-semibold">Then and now</span>
              <span className="block text-small text-quiet">
                {years[0].label} to {years.at(-1)!.label}
              </span>
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

type TrackProps = Pick<Props, "years" | "position"> & Partial<Pick<Props, "onSettle">>;

export function YearTrack({ years, position, onSettle }: TrackProps) {
  const last = years.length - 1;
  // While it closes, the position can already belong to another city with more years.
  const nearestTo = (at: number) => Math.min(last, Math.max(0, Math.round(at)));
  const [nearest, setNearest] = useState(() => nearestTo(position.get()));
  const thumb = useTransform(position, (at) => `${(Math.min(last, Math.max(0, at)) / last) * 100}%`);

  useMotionValueEvent(position, "change", (at) => setNearest(nearestTo(at)));

  function settleOn(index: number) {
    const target = Math.min(last, Math.max(0, index));
    animate(position, target, snap);
    onSettle?.(years[target].year);
  }

  return (
    <div className="relative h-14 min-w-0 flex-1 has-focus-visible:rounded-xl has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-pink">
      <div aria-hidden className="absolute inset-x-0 top-10 h-0.5 rounded-full bg-ink/25" />
      {years.map((photo, index) => (
        <Stop key={photo.year} photo={photo} index={index} last={last} position={position} />
      ))}
      <motion.div
        aria-hidden
        style={{ left: thumb }}
        className="absolute top-10 mt-px size-6 -translate-1/2 rounded-full bg-pink ring-4 ring-surface"
      />
      <input
        type="range"
        aria-label="Year of the photo"
        aria-valuetext={years[nearest].label}
        min={0}
        max={last}
        step="any"
        // The thumb is drawn above. This invisible one only does the work.
        value={nearest}
        onChange={(event) => position.set(Number(event.target.value))}
        onPointerUp={() => settleOn(Math.round(position.get()))}
        onKeyDown={(event) => {
          const target = {
            ArrowLeft: nearest - 1, ArrowDown: nearest - 1, ArrowRight: nearest + 1, ArrowUp: nearest + 1,
            Home: 0, End: last,
          }[event.key];
          if (target === undefined) return;
          event.preventDefault();
          settleOn(target);
        }}
        className="absolute -inset-x-3 inset-y-0 w-[calc(100%+1.5rem)] cursor-grab touch-none opacity-0 active:cursor-grabbing"
      />
    </div>
  );
}

/** Year labels swell as the thumb comes near, and make room for each other. */
function Stop({ photo, index, last, position }: { photo: PhotoYear; index: number; last: number; position: MotionValue<number> }) {
  const closeness = useTransform(position, (at) => Math.max(0, 1 - Math.abs(at - index)));
  const scale = useTransform(closeness, [0, 1], [1, 1.25]);
  const y = useTransform(closeness, [0, 1], [0, -3]);
  const opacity = useTransform(closeness, [0, 1], [0.72, 1]);
  return (
    <div aria-hidden style={{ left: `${(index / last) * 100}%` }} className="absolute top-0 h-full">
      <motion.span
        style={{ scale, y, opacity }}
        className={clsx(
          "absolute top-2 origin-bottom -translate-x-1/2 text-small font-semibold",
          // Nine labels do not fit on a phone. The giant year above says the rest.
          index > 0 && index < last && "max-md:hidden",
        )}
      >
        {photo.year}
      </motion.span>
      <span className="absolute top-10 mt-px size-1.5 -translate-1/2 rounded-full bg-ink" />
    </div>
  );
}

/** The year in giant digits, counting along while the slider moves. */
export function BigYear({ years, position }: Pick<Props, "years" | "position">) {
  const yearAt = (position: number) => {
    const at = Math.min(years.length - 1, Math.max(0, position));
    const before = years[Math.floor(at)].year;
    const after = years[Math.ceil(at)].year;
    return Math.round(before + (after - before) * (at % 1));
  };
  const [year, setYear] = useState(() => yearAt(position.get()));
  useMotionValueEvent(position, "change", (at) => setYear(yearAt(at)));

  return (
    <motion.p
      aria-hidden
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 40 }}
      transition={glide}
      className={clsx(
        "relative font-display text-year text-white max-md:w-fit md:drop-shadow-[0_4px_24px_rgb(12_13_43/0.55)]",
        // A shadow of the digits themselves would be drawn anew in every frame they roll, which is too much for a phone.
        "max-md:before:absolute max-md:before:-inset-x-6 max-md:before:-inset-y-5 max-md:before:-z-1 max-md:before:bg-radial max-md:before:from-midnight/45 max-md:before:to-transparent max-md:before:to-70%",
      )}
    >
      <RollingNumber value={year} plain />
    </motion.p>
  );
}
