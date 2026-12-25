import type { Metadata } from "next";
import { heroPreloads } from "@/features/start/hero-photos";
import { site } from "@/site.config";

export const metadata: Metadata = {
  title: { absolute: site.homeTitle },
  alternates: { canonical: "/" },
};

/** The screen itself is drawn by the layout, which stays mounted. */
export default function StartPage() {
  return heroPreloads.map(({ href, media }) => (
    // The photo goes into WebGL, so it is fetched like data and not like an image.
    <link key={href} rel="preload" as="fetch" crossOrigin="anonymous" fetchPriority="high" href={href} media={media} />
  ));
}
