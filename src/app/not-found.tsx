import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Nothing here" };

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-content-center gap-6 bg-cobalt p-6 text-white">
      <h1 className="font-display text-display">Nothing stands here.</h1>
      <p className="max-w-xl text-lead">
        The project may have been finished or withdrawn. You can still look up the address itself.
      </p>
      <Link href="/" className="flex h-12 w-fit items-center rounded-full bg-white px-6 font-semibold text-ink">
        Search an address
      </Link>
    </main>
  );
}
