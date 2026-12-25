"use client";

import { AnimatePresence, motion, useDragControls } from "motion/react";
import { type ReactNode, useEffect, useRef } from "react";
import { glide } from "@/lib/motion";

type Props = {
  /** What it is about, or nothing. */
  id?: string;
  label?: string;
  onClose: () => void;
  children: ReactNode;
};

const FAR_ENOUGH = 70;
const FAST_ENOUGH = 400;

/** How much of the screen it takes up at most. Matches `max-h-[62dvh]` below. */
export const SHEET_SHARE = 0.62;

/** On a phone, whatever someone opens gets this card at the bottom of the map, in place of the list. */
export function ProjectSheet({ id, ...props }: Props) {
  return <AnimatePresence>{id && <Sheet key="project" id={id} {...props} />}</AnimatePresence>;
}

function Sheet({ id, label, onClose, children }: Props) {
  const section = useRef<HTMLElement>(null);
  const controls = useDragControls();

  useEffect(() => section.current?.focus({ preventScroll: true }), [id]);

  return (
    <motion.section
      ref={section}
      tabIndex={-1}
      aria-label={label}
      onKeyDown={(event) => event.key === "Escape" && onClose()}
      initial={{ y: "110%" }}
      animate={{ y: 0 }}
      exit={{ y: "110%" }}
      transition={glide}
      drag="y"
      dragListener={false}
      dragControls={controls}
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0.04, bottom: 0.9 }}
      onDragEnd={(_, { offset, velocity }) => {
        if (offset.y > FAR_ENOUGH || velocity.y > FAST_ENOUGH) onClose();
      }}
      className="fixed inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-20 flex max-h-[62dvh] flex-col rounded-4xl bg-surface shadow-2xl shadow-midnight/40 outline-none"
    >
      <div aria-hidden onPointerDown={(event) => controls.start(event)} className="flex h-7 shrink-0 touch-none items-center justify-center">
        <span className="h-1.5 w-11 rounded-full bg-line" />
      </div>
      <div data-scroller className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-5">{children}</div>
    </motion.section>
  );
}
