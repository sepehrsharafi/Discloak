import { clsx } from "clsx";

/** The pink dot. It always stands for the address you searched. */
export function YouDot({ className }: { className?: string }) {
  return <span aria-hidden className={clsx("block size-4 shrink-0 rounded-full bg-pink", className)} />;
}
