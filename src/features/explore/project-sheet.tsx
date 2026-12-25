"use client";

import { animate, AnimatePresence, motion, useDragControls, useIsPresent, useMotionValue, useReducedMotion } from "motion/react";
import { type ReactNode, useEffect, useRef } from "react";
import { easeGlide, glide } from "@/lib/motion";
import { GripBar, gripStrip, useSheetGrip } from "./sheet-grip";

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
  const scroller = useRef<HTMLDivElement>(null);
  const controls = useDragControls();
  const still = useReducedMotion();
  const y = useMotionValue(0);
  const isOpen = useIsPresent();
  useSheetGrip({ controls, scroller, canRise: false });

  useEffect(() => section.current?.focus({ preventScroll: true }), [id]);

  // Opened again while it was still on its way out.
  useEffect(() => {
    if (isOpen && y.get() !== 0) animate(y, 0, glide);
  }, [isOpen, y]);

  const sheet = (
    <motion.section
      ref={section}
      tabIndex={-1}
      aria-label={label}
      onKeyDown={(event) => event.key === "Escape" && onClose()}
      drag="y"
      dragListener={false}
      dragControls={controls}
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0.04, bottom: 0.9 }}
      onDragEnd={(_, { offset, velocity }) => {
        if (offset.y <= FAR_ENOUGH && velocity.y <= FAST_ENOUGH) return;
        // It leaves from where the finger let go, instead of springing back first.
        y.stop();
        onClose();
      }}
      style={{ y }}
      className="flex max-h-[62dvh] flex-col will-change-transform rounded-4xl bg-surface shadow-2xl shadow-midnight/40 outline-none"
    >
      <div aria-hidden onPointerDown={(event) => controls.start(event)} className={gripStrip}>
        <GripBar />
      </div>
      <div ref={scroller} data-scroller className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-5">{children}</div>
    </motion.section>
  );

  const [away, here] = [still ? "translateY(0%)" : "translateY(110%)", "translateY(0%)"];
  return (
    // Written out as a transform, and apart from the dragging, because the graphics card can move that by itself.
    <motion.div
      initial={{ transform: away, opacity: still ? 0 : 1 }}
      animate={{ transform: here, opacity: 1 }}
      exit={{ transform: away, opacity: still ? 0 : 1, transition: { duration: 0.3, ease: easeGlide } }}
      transition={{ duration: 0.5, ease: easeGlide }}
      className="fixed inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-20 [view-transition-name:card]"
    >
      {sheet}
    </motion.div>
  );
}
