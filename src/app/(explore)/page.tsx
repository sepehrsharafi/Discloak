import type { Metadata } from "next";
import { site } from "@/site.config";

export const metadata: Metadata = {
  title: { absolute: site.homeTitle },
  alternates: { canonical: "/" },
};

/** The screen itself is drawn by the layout, which stays mounted. */
export default function StartPage() {
  return null;
}
