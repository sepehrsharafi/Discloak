"use client";

import { clsx } from "clsx";
import { animate, AnimatePresence, motion, useDragControls, useIsPresent, useMotionValue, useReducedMotion } from "motion/react";
import { type ReactNode, type RefObject, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { glide } from "@/lib/motion";
import { useWideScreen } from "@/lib/use-media";
import type { Arrival } from "@/lib/journey";
import { GripBar, gripStrip, useSheetGrip } from "./sheet-grip";

type SheetStop = "peek" | "half" | "full";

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

/** The cloak gets a head start, so the panel comes in over the map and not over the start screen. */
const arriving = { ...glide, visualDuration: 0.6, delay: 0.5 };

type Props = {
  /** Set while someone comes from the start screen. The panel then slides in, and the keyboard carries on here. */
  arrival: Arrival;
  /** Stands above the content on a wide screen. A phone has it on top of the map instead. */
  header: ReactNode;
  children: ReactNode;
  /** Whatever someone opened. It takes the place of the content on a wide screen. A phone shows it in a `ProjectSheet`. */
  details?: { id: string; content: ReactNode } | null;
  /** Goes up each time the sheet should close by itself, to make the map the one thing to see. */
  closings?: number;
  /** Whether the sheet makes room for something else. */
  away: boolean;
};

/** A card beside the map, or on a phone a sheet that slides up over it. */
export function Panel({ header, details, children, arrival, closings = 0, away }: Props) {
  const section = useRef<HTMLElement>(null);
  const wide = useWideScreen();
  // It knows by itself how far it is up, so nothing around it has to be drawn again when it moves.
  const [stop, setStop] = useState<SheetStop>("peek");
  const [closed, setClosed] = useState(closings);
  if (closed !== closings) {
    setClosed(closings);
    setStop("peek");
  }

  const takesFocus = arrival !== null;

  useEffect(() => {
    if (takesFocus) section.current?.focus({ preventScroll: true });
  }, [takesFocus]);

  if (wide) return <Side section={section} arrival={arrival} header={header} details={details}>{children}</Side>;
  return <Sheet section={section} arrival={arrival} away={away} stop={stop} onStop={setStop}>{children}</Sheet>;
}

/** The search field on a phone, on top of the map. */
export function TopBar({ arrival, children }: Pick<Props, "arrival" | "children">) {
  return (
    <motion.div
      initial={arrival ? { y: "-250%" } : false}
      animate={{ y: arrival === "hidden" ? "-250%" : 0 }}
      transition={arriving}
      className="fixed inset-x-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-30 [view-transition-name:top-bar]"
    >
      {children}
    </motion.div>
  );
}

type Section = {
  section: RefObject<HTMLElement | null>;
  children: ReactNode;
} & Pick<Props, "arrival">;

/** The last line fades out, to show that there is more. It lies on top, because a mask would be worked out anew with every step of the scrolling. */
const FadeOut = () => <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-1 h-7 bg-linear-to-t from-surface to-transparent" />;

const page = "scroll-quiet absolute inset-0 px-6 pt-2 pb-8";

function Side({ section, arrival, header, details, children }: Section & Pick<Props, "header" | "details">) {
  return (
    <motion.section
      ref={section}
      tabIndex={-1}
      aria-label="About this spot"
      // Without an arrival it takes the place of `BlockLoading` at once.
      initial={arrival ? { x: "-110%" } : false}
      animate={{ x: arrival === "hidden" ? "-110%" : 0 }}
      transition={arriving}
      className="fixed inset-y-4 left-4 z-10 [view-transition-name:panel] flex w-88 flex-col overflow-hidden rounded-4xl bg-surface shadow-2xl shadow-midnight/20 outline-none lg:w-108"
    >
      <div className="px-6 pt-5">{header}</div>
      <div className="relative mt-3 min-h-0 flex-1 overflow-clip [--arrive-from:translateX(2rem)]">
        {/* Stays underneath, so going back is instant and leads to the same place in the list. */}
        <div
          data-scroller
          inert={Boolean(details)}
          className={clsx(
            page,
            details
              ? "invisible opacity-0 transition-[translate,opacity,visibility] duration-150 motion-safe:-translate-x-8"
              : "transition-[translate,opacity] delay-60 duration-400 ease-glide",
          )}
        >
          {children}
        </div>
        <AnimatePresence initial={false}>
          {details && <DetailsPage key={details.id}>{details.content}</DetailsPage>}
        </AnimatePresence>
        <FadeOut />
      </div>
    </motion.section>
  );
}

/** Comes in piece by piece, see `Details`, and leaves as a whole, the way it came. */
function DetailsPage({ children }: { children: ReactNode }) {
  const still = useReducedMotion();
  return (
    <motion.div
      data-scroller
      inert={!useIsPresent()}
      // Written out as a transform, because the graphics card can move that by itself.
      animate={{ opacity: 1, transform: "translateX(0px)" }}
      exit={{ opacity: 0, transform: still ? "translateX(0px)" : "translateX(32px)" }}
      transition={{ duration: 0.15, ease: "easeOut" }}
      className={page}
    >
      {children}
    </motion.div>
  );
}

const stops: SheetStop[] = ["peek", "half", "full"];

/** From here on a pull or a flick counts, even when the next stop is still far away. */
const FAR_ENOUGH = 24;
const FAST_ENOUGH = 250;

function Sheet({ section, arrival, children, stop, onStop, away }: Section & Pick<Props, "away"> & { stop: SheetStop; onStop: (stop: SheetStop) => void }) {
  const heights = sheetHeights(useScreenHeight());
  const controls = useDragControls();
  const dragged = useRef(false);
  const scroller = useRef<HTMLDivElement>(null);
  const offset = heights.full - heights[stop];
  const isPeeking = stop === "peek";
  const y = useMotionValue(offset);

  useSheetGrip({ controls, scroller, canRise: stop !== "full", disabled: isPeeking });

  // What shows of a closed sheet is always its beginning.
  useEffect(() => {
    if (isPeeking) scroller.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [isPeeking]);

  function settle(moved: number, velocity: number) {
    const landing = heights[stop] - moved - velocity * 0.18;
    let next = stops.reduce((a, b) => (Math.abs(heights[b] - landing) < Math.abs(heights[a] - landing) ? b : a));
    const isFlick = Math.abs(velocity) > FAST_ENOUGH;
    if (next === stop && (isFlick || Math.abs(moved) > FAR_ENOUGH)) {
      next = stops[stops.indexOf(stop) - Math.sign(isFlick ? velocity : moved)] ?? stop;
    }
    if (next === stop) animate(y, offset, glide);
    else onStop(next);
  }

  const sheet = (
    <motion.section
      ref={section}
      tabIndex={-1}
      inert={away}
      aria-label="About this spot"
      initial={arrival ? { y: heights.full + 40 } : false}
      animate={{ y: arrival === "hidden" ? heights.full + 40 : offset }}
      transition={arrival ? arriving : glide}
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
      style={{ y, height: heights.full }}
      // On a layer of its own, or it would be drawn anew in every frame it moves.
      className="pointer-events-auto flex flex-col will-change-transform rounded-t-4xl bg-surface shadow-2xl shadow-midnight/40 outline-none"
    >
      <button
        type="button"
        aria-label={isPeeking ? "Open the panel" : "Close the panel"}
        aria-expanded={!isPeeking}
        onPointerDown={(event) => !isPeeking && controls.start(event)}
        onClick={() => onStop(isPeeking ? "half" : "peek")}
        className={gripStrip}
      >
        <GripBar />
      </button>
      <div
        ref={scroller}
        className={isPeeking ? "min-h-0 flex-1 touch-none overflow-hidden px-5 select-none" : "scroll-quiet min-h-0 flex-1 px-5"}
        // Room for the part of the sheet that hangs below the screen.
        style={{ paddingBottom: `calc(${offset + 24}px + env(safe-area-inset-bottom))` }}
      >
        {children}
      </div>
      <FadeOut />
    </motion.section>
  );

  return (
    // Making room is a transition of its own, which stays smooth on a slow phone while the next sheet is being built.
    <div
      className={clsx(
        "pointer-events-none fixed inset-x-0 bottom-0 z-20 transition-[translate,visibility] ease-glide motion-reduce:transition-none",
        away ? "invisible translate-y-[calc(100%+2.5rem)] duration-300" : "duration-450",
      )}
    >
      {sheet}
    </div>
  );
}
