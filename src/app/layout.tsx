import type { Metadata, Viewport } from "next";
import { Google_Sans_Flex } from "next/font/google";
import type { ReactNode } from "react";
import { site } from "@/site.config";
import "./globals.css";

const brand = Google_Sans_Flex({
  subsets: ["latin", "latin-ext"],
  axes: ["wdth", "ROND"],
  variable: "--font-brand",
  // Next has no measurements for this font yet, so there is nothing to adjust.
  adjustFontFallback: false,
  fallback: ["system-ui", "sans-serif"],
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.homeTitle, template: `%s - ${site.name}` },
  description: site.tagline,
  openGraph: { siteName: site.name, type: "website" },
};

export const viewport: Viewport = { themeColor: "#2a31ff", viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={brand.variable}>
      <body>{children}</body>
    </html>
  );
}
