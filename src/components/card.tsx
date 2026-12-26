"use client";

import { clsx } from "clsx";
import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useId, useState } from "react";
import { unfold } from "@/lib/motion";
import { Icon } from "./icon";

type Props = {
  /** What always shows. */
  summary: ReactNode;
  /** What shows once it is open. */
  children: ReactNode;
};

/** The one card there is. Anything that opens in place looks and moves like this. */
export function Card({ summary, children }: Props) {
  const content = useId();
  const [open, setOpen] = useState(false);
  return (
    <div
      className={clsx(
        "rounded-2xl bg-wash transition-colors duration-200",
        open ? "inset-ring inset-ring-line" : "hover:bg-line/70",
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={content}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-3 rounded-2xl p-4 text-left"
      >
        <span className="min-w-0 flex-1">{summary}</span>
        <Icon name="down" className={clsx("size-4 text-quiet transition-transform duration-300", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={content}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={unfold}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
