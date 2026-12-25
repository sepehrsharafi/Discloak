"use client";

import { clsx } from "clsx";
import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useId, useState } from "react";
import { unfold } from "@/lib/motion";
import { Icon } from "./icon";

type Props = {
  /** What always shows. */
  summary: ReactNode;
  /** A short value on the right, next to the arrow. */
  aside?: ReactNode;
  /** What shows once it is open. */
  children: ReactNode;
  open: boolean;
  onToggle: () => void;
  onFocus?: () => void;
  /** Stands out, because something on the map points at it. */
  highlighted?: boolean;
};

/** The one card there is. Anything that opens in place looks and moves like this. */
export function Card({ summary, aside, children, open, onToggle, onFocus, highlighted = false }: Props) {
  const content = useId();
  return (
    <div
      className={clsx(
        "rounded-2xl transition-colors duration-200",
        highlighted ? "bg-line" : "bg-wash hover:bg-line/70",
        open && "bg-wash! inset-ring inset-ring-line",
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={content}
        onClick={onToggle}
        onFocus={onFocus}
        className="flex w-full items-center gap-3 rounded-2xl p-4 text-left"
      >
        <span className="min-w-0 flex-1">{summary}</span>
        {aside && <span className="shrink-0 text-small text-quiet">{aside}</span>}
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

/** A card that looks after itself, for when nobody else needs to know. */
export function SelfCard(props: Omit<Props, "open" | "onToggle">) {
  const [open, setOpen] = useState(false);
  return <Card {...props} open={open} onToggle={() => setOpen(!open)} />;
}
