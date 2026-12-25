import type { Metadata } from "next";
import { site } from "@/site.config";

type Props = {
  title: string;
  description: string;
  /** The one address of this page, such as "/new-york". */
  path: string;
  /** What its share image shows. */
  alt: string;
  /** Where that image is, if not in the `opengraph-image` file next to the page. */
  image?: string;
};

/** What search results and shared links show. */
export function pageMetadata({ title, description, path, alt, image = `${path}/opengraph-image` }: Props): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: site.name,
      locale: "en_US",
      url: path,
      title,
      description,
      images: [{ url: image, alt, width: 1200, height: 630 }],
    },
  };
}
