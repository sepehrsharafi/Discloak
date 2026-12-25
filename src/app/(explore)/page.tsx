import type { Metadata } from "next";
import { heroPreloads } from "@/features/start/hero-photos";
import { siteThings, StructuredData } from "@/features/pages/structured-data";
import { site } from "@/site.config";

export const metadata: Metadata = {
  title: { absolute: site.homeTitle },
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: site.name, locale: "en_US", url: "/", title: site.homeTitle, description: site.description },
};

/** The screen itself is drawn by the layout, which stays mounted. */
export default function StartPage() {
  return (
    <>
      <StructuredData things={siteThings()} />
      {heroPreloads.map(({ href, media }) => (
        // The photo goes into WebGL, so it is fetched like data and not like an image.
        <link key={href} rel="preload" as="fetch" crossOrigin="anonymous" fetchPriority="high" href={href} media={media} />
      ))}
    </>
  );
}
