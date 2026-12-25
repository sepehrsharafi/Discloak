import type { ReactNode } from "react";
import { Explorer } from "@/features/explore/explorer";

/** Keeps the map alive between the start screen and the block view. */
export default function ExploreLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Explorer />
      {children}
    </>
  );
}
