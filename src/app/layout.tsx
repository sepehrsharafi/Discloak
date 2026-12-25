import type { Metadata, Viewport } from "next";
import { Google_Sans_Flex, Newsreader } from "next/font/google";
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

/** For the one big headline. */
const accent = Newsreader({ subsets: ["latin"], axes: ["opsz"], variable: "--font-headline", fallback: ["Georgia", "serif"] });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.homeTitle, template: `%s - ${site.name}` },
  description: site.description,
  applicationName: site.name,
  openGraph: { siteName: site.name, type: "website", locale: "en_US" },
  twitter: { card: "summary_large_image" },
  // Lets Google show the whole share image and as much text as it likes.
  robots: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  // An iPhone would take house numbers for phone numbers.
  formatDetection: { telephone: false, address: false, email: false },
  appleWebApp: { title: site.name },
  // Proves to the search engines whose site it is, see .env.example.
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION } : undefined,
  },
};

export const viewport: Viewport = { themeColor: "#2a31ff", viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${brand.variable} ${accent.variable}`}>
      <body>{children}</body>
    </html>
  );
}
