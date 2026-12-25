"use client";

import { motion, useDragControls } from "motion/react";
import { type ReactNode, type RefObject, useEffect, useRef, useSyncExternalStore } from "react";
import { glide } from "@/lib/motion";
import { useWideScreen } from "@/lib/use-media";

export type SheetStop = "peek" | "half" | "full";

/** Keeps the search field in sight, even when the sheet is all the way up. */
const TOP_BAR = 76;

/** How much of the sheet shows at each stop, in pixels. */
export function sheetHeights(screen: number): Record<SheetStop, number> {
  return { peek: 196, half: Math.round(screen * 0.55), full: screen - TOP_BAR };
}

export function useScreenHeight() {
  return useSyncExternalStore(
    (notify) => {
      window.addEventListener("resize", notify);
      return () => window.removeEventListener("resize", notify);
    },
    () => window.innerHeight,
    () => 800,
  );
}

type Props = {
  /** Someone just arrived from the start screen, so the panel slides in and the keyboard should carry on here. */
  takesFocus: boolean;
  /** Stands above the content on a wide screen. A phone has it on top of the map instead. */
  header: ReactNode;
  children: ReactNode;
  stop: SheetStop;
  onStop: (stop: SheetStop) => void;
  /** Whether the sheet makes room for something else. */
  away: boolean;
};

/** A card beside the map, or on a phone a sheet that slides up over it. */
export function Panel({ takesFocus, header, children, ...sheet }: Props) {
  const section = useRef<HTMLElement>(null);
  const wide = useWideScreen();

  useEffect(() => {
    if (takesFocus) section.current?.focus({ preventScroll: true });
  }, [takesFocus]);

  if (wide) return <Side section={section} slidesIn={takesFocus} header={header}>{children}</Side>;
  return <Sheet section={section} slidesIn={takesFocus} {...sheet}>{children}</Sheet>;
}

type Section = {
  section: RefObject<HTMLElement | null>;
  /** Otherwise it takes the place of `BlockLoading` at once. */
  slidesIn: boolean;
  children: ReactNode;
};

function Side({ section, slidesIn, header, children }: Section & Pick<Props, "header">) {
  return (
    <motion.section
      ref={section}
      tabIndex={-1}
      aria-label="About this spot"
      initial={slidesIn && { x: "-110%" }}
      animate={{ x: 0 }}
      transition={{ ...glide, visualDuration: 0.8 }}
      className="fixed inset-y-4 left-4 z-10 flex w-88 flex-col overflow-hidden rounded-4xl bg-surface shadow-2xl shadow-midnight/20 outline-none lg:w-108"
    >
      <div className="px-6 pt-5">{header}</div>
      <div data-scroller className="scroll-quiet mt-3 min-h-0 flex-1 px-6 pt-2 pb-8">{children}</div>
    </motion.section>
  );
}

const higher: Record<SheetStop, SheetStop> = { peek: "half", half: "full", full: "peek" };

function Sheet({ section, slidesIn, children, stop, onStop, away }: Section & Pick<Props, "stop" | "onStop" | "away">) {
  const heights = sheetHeights(useScreenHeight());
  const controls = useDragControls();
  const dragged = useRef(false);
  const offset = heights.full - heights[stop];
  const isPeeking = stop === "peek";

  function settle(moved: number, velocity: number) {
    const landing = heights[stop] - moved - velocity * 0.18;
    const stops = Object.keys(heights) as SheetStop[];
    onStop(stops.reduce((a, b) => (Math.abs(heights[b] - landing) < Math.abs(heights[a] - landing) ? b : a)));
  }

  return (
    <motion.section
      ref={section}
      tabIndex={-1}
      inert={away}
      aria-label="About this spot"
      initial={slidesIn && { y: heights.full }}
      animate={{ y: away ? heights.full + 40 : offset }}
      transition={glide}
      drag="y"
      dragListener={false}
      dragControls={controls}
      dragConstraints={{ top: 0, bottom: heights.full - heights.peek }}
      dragElastic={0.06}
      onPointerDownCapture={(event) => {
        dragged.current = false;
        // There is nothing to scroll yet, so a swipe anywhere pulls the sheet up.
        if (isPeeking) controls.start(event);
      }}
      onDragStart={() => {
        dragged.current = true;
      }}
      onDragEnd={(_, { offset: moved, velocity }) => settle(moved.y, velocity.y)}
      onClickCapture={(event) => {
        // Letting go of the sheet over a button does not press it.
        if (!dragged.current) return;
        event.preventDefault();
        event.stopPropagation();
      }}
      style={{ height: heights.full }}
      className="fixed inset-x-0 bottom-0 z-20 flex flex-col rounded-t-4xl bg-surface shadow-2xl shadow-midnight/40 outline-none"
    >
      <button
        type="button"
        aria-label={stop === "full" ? "Make the panel smaller" : "Make the panel bigger"}
        onPointerDown={(event) => !isPeeking && controls.start(event)}
        onClick={() => onStop(higher[stop])}
        className="flex h-7 shrink-0 touch-none items-center justify-center"
      >
        <span className="h-1.5 w-11 rounded-full bg-line" />
      </button>
      <div
        className={isPeeking ? "min-h-0 flex-1 touch-none overflow-hidden px-5 select-none" : "scroll-quiet min-h-0 flex-1 px-5"}
        // Room for the part of the sheet that hangs below the screen.
        style={{ paddingBottom: `calc(${offset + 24}px + env(safe-area-inset-bottom))` }}
      >
        {children}
      </div>
    </motion.section>
  );
}
