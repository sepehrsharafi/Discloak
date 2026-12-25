"use client";

import { clsx } from "clsx";
import { motion } from "motion/react";
import { YouDot } from "@/components/you-dot";
import type { Point } from "@/features/start/guide";
import { DOT_TIME } from "./journey";

/** The dot that leaves the search field and goes where the address will be. */
export function TravelingDot({ from, to }: { from: Point; to: Point }) {
  return (
    <motion.div
      initial={{ x: from.x, y: from.y }}
      animate={{ x: to.x, y: to.y }}
      transition={{ duration: DOT_TIME, ease: [0.6, 0, 0.2, 1] }}
      className="pointer-events-none fixed top-0 left-0 z-30"
    >
      <YouDot className="size-5 -translate-1/2 ring-4 ring-white" />
    </motion.div>
  );
}

/** Rings that keep spreading from where the cloak is about to open, for as long as the map takes. */
export function Waiting({ at, className }: { at: Point; className: string }) {
  return (
    <div role="status" style={{ left: at.x, top: at.y }} className="pointer-events-none fixed z-29">
      <span className="sr-only">Loading the map</span>
      <motion.span
        aria-hidden
        className={clsx("absolute -top-2.5 -left-2.5 size-5 rounded-full", className)}
        initial={{ scale: 1, opacity: 0.6 }}
        animate={{ scale: 5, opacity: 0 }}
        transition={{ duration: 1.1, ease: "easeOut", repeat: Infinity }}
      />
    </div>
  );
}
