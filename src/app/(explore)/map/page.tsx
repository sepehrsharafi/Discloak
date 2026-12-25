import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Map",
  // Endless combinations of addresses and settings, nothing worth indexing.
  robots: { index: false },
};

/** The screen itself is drawn by the layout, which stays mounted. */
export default function MapPage() {
  return null;
}
