import type { Metadata } from "next";
import { Suspense } from "react";
import { mapMetadata } from "@/features/explore/map-metadata";

type Props = PageProps<"/map">;

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(await searchParams)) if (typeof value === "string") params.set(name, value);
  return {
    // The map works without a title of its own, so a database that does not answer never takes it down.
    ...(await mapMetadata(params).catch((error): Metadata => {
      console.error(error);
      return { title: "The map" };
    })),
    alternates: undefined,
    // Endless combinations of addresses and settings, nothing worth indexing.
    robots: { index: false },
  };
}

/** Tells Next.js that only the title and the share image wait for the address, and the screen does not. */
async function WaitsForAddress({ searchParams }: Pick<Props, "searchParams">) {
  await searchParams;
  return null;
}

/** The screen itself is drawn by the layout, which stays mounted. */
export default function MapPage({ searchParams }: Props) {
  return (
    <Suspense fallback={null}>
      <WaitsForAddress searchParams={searchParams} />
    </Suspense>
  );
}
