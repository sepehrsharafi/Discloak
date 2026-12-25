import type { ReactNode } from "react";

/** A titled part of the owner view. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1 text-small text-quiet">{title}</h3>
      {children}
    </section>
  );
}

/** Shown in place of a section's content when its source does not answer. */
export function NotAnswering({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <p>
      {what} are not answering.{" "}
      <button type="button" onClick={onRetry} className="font-semibold underline underline-offset-4">
        Try again
      </button>
    </p>
  );
}

export const Loading = () => <div aria-busy className="h-24 animate-pulse rounded-2xl bg-wash" />;
