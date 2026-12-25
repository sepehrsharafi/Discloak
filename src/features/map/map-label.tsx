"use client";

import { clsx } from "clsx";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { snap } from "@/lib/motion";

type Props = {
  /** How far above the point it floats, in pixels. */
  above: number;
  lit?: boolean;
  children: ReactNode;
};

/** A small name tag over a place on the map. */
export function MapLabel({ above, lit = false, children }: Props) {
  return (
    <motion.span
      style={{ bottom: `calc(50% + ${above}px)`, x: "-50%" }}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={snap}
      className={clsx(
        "pointer-events-none absolute left-1/2 rounded-lg px-2.5 py-1 font-sans text-small font-medium whitespace-nowrap",
        lit ? "bg-yellow text-midnight" : "bg-ink text-surface",
      )}
    >
      {children}
    </motion.span>
  );
}
