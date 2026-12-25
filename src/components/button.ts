import { clsx } from "clsx";

const looks = {
  /** The one thing to do next. */
  primary: "bg-ink text-surface",
  /** Something else you can do. */
  secondary: "inset-ring inset-ring-line hover:bg-wash",
  /** Anything about linked buildings, in the color of their lights. */
  linked: "bg-yellow text-midnight",
};

/** Classes for a button, or for a link that acts like one. */
export const button = (look: keyof typeof looks, className?: string) =>
  clsx(
    "inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 font-semibold transition-colors",
    looks[look],
    className,
  );
