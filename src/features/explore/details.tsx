"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { BackButton } from "@/components/back-button";
import { Icon } from "@/components/icon";
import { useWideScreen } from "@/lib/use-media";

type Props = {
  title: string;
  subtitle: ReactNode;
  onClose: () => void;
  /** Where closing leads. */
  backLabel: string;
  children: ReactNode;
};

/** Whatever someone opened from the overview: a project, or the address itself. There is one way in and one way out. */
export function Details({ title, subtitle, onClose, backLabel, children }: Props) {
  const article = useRef<HTMLElement>(null);
  const wide = useWideScreen();

  // Starts at the top, however far down the list it was picked from.
  useEffect(() => {
    article.current?.closest("[data-scroller]")?.scrollTo(0, 0);
    article.current?.focus({ preventScroll: true });
  }, []);

  return (
    <article ref={article} tabIndex={-1} className="cascade space-y-4 outline-none">
      {wide && <BackButton onClick={onClose}>{backLabel}</BackButton>}
      <header className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-lead font-semibold text-balance">{title}</h2>
          <p className="flex items-center gap-1.5 text-quiet">{subtitle}</p>
        </div>
        {!wide && (
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="-mr-1 grid size-11 shrink-0 place-items-center rounded-full bg-wash"
          >
            <Icon name="close" className="size-4" />
          </button>
        )}
      </header>
      {children}
    </article>
  );
}
