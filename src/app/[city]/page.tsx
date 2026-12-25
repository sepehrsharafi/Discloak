import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cities, findCity } from "@/cities";
import { CityView, cityOverview } from "@/features/pages/city-view";

type Props = PageProps<"/[city]">;

/** Arrives complete, like every public page. */
export const ensureStatic = "navigation";
export const instant = false;

export const generateStaticParams = () => cities.map(({ id }) => ({ city: id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const city = findCity((await params).city);
  if (!city) return {};
  return {
    title: `What's being built in ${city.name}?`,
    description: (await cityOverview(city.id)).answer,
    alternates: { canonical: `/${city.id}` },
  };
}

export default async function CityPage({ params }: Props) {
  const city = findCity((await params).city);
  if (!city) notFound();
  return <CityView city={city} />;
}
