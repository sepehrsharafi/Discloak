import { clsx } from "clsx";
import Link from "next/link";
import type { ReactNode } from "react";
import type { City } from "@/cities/types";
import { YouDot } from "@/components/you-dot";
import { site } from "@/site.config";

type Props = {
  /** The city it is about, for the way back to it. */
  city?: City;
  /** A line above the question, such as the neighborhood. */
  context: ReactNode;
  question: string;
  answer: string;
  action?: { label: string; href: string };
  /** Without one, the page gets to its point sooner. */
  skyline?: ReactNode;
  children: ReactNode;
};

/** The question people typed, the answer right below it, and the towers it is about. */
export function PageShell({ city, context, question, answer, action, skyline, children }: Props) {
  return (
    <>
      <header className="bg-cobalt text-white">
        <div
          className={clsx(
            "mx-auto grid max-w-7xl grid-cols-1 gap-x-12 px-5 md:px-10",
            skyline && "md:min-h-[86dvh] md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]",
          )}
        >
          <div className="flex flex-col pt-6 pb-10 md:pt-10 md:pb-16">
            <Link href="/" className="font-display text-title">
              {site.name}
            </Link>
            <div className="my-auto pt-14 md:py-10">
              <p className="mb-4">{context}</p>
              <h1 className="font-display text-display text-balance">{question}</h1>
              <p className="mt-5 max-w-xl text-lead text-pretty">{answer}</p>
              {action && (
                <Link
                  href={action.href}
                  // The map is not in any search engine, so there is no need to follow every link to it.
                  rel="nofollow"
                  className="mt-7 inline-flex h-12 items-center gap-3 rounded-full bg-white pr-6 pl-5 font-semibold text-ink"
                >
                  <YouDot className="size-3" />
                  {action.label}
                </Link>
              )}
            </div>
          </div>
          {skyline && <div className="h-72 md:h-auto md:pt-24">{skyline}</div>}
        </div>
      </header>
      <main className="mx-auto max-w-7xl divide-y divide-line px-5 py-4 *:py-10 md:px-10 md:*:py-14">{children}</main>
      <nav aria-label="More pages" className="mx-auto flex max-w-7xl flex-wrap gap-x-6 gap-y-2 border-t border-line px-5 py-8 font-medium md:px-10">
        <Link href="/">Search an address</Link>
        {city && <Link href={`/${city.id}`}>All of {city.name}</Link>}
        <Link href="/cities">All cities</Link>
        <Link href="/about">About {site.name}</Link>
      </nav>
    </>
  );
}

/** Running text for a section, a few paragraphs at most. */
export const Text = ({ children }: { children: ReactNode }) => (
  <div className="max-w-2xl space-y-4 text-lead text-pretty [&_a]:underline [&_a]:underline-offset-4">{children}</div>
);

/** A heading on the left, its content on the right. */
export function PageSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-12 gap-y-6 md:grid-cols-[1fr_1.9fr]">
      <h2 className="font-display text-title text-balance">{title}</h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
