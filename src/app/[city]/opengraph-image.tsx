import { cities, findCity } from "@/cities";
import { cityOverview } from "@/features/pages/city-view";
import { photoShareImage, shareImage, shareImageSize } from "@/features/pages/share-image";
import { hasStories, storiesOf } from "@/features/start/stories";
import { plural } from "@/lib/text";
import { site } from "@/site.config";

type Props = { params: Promise<{ city: string }> };

export const generateStaticParams = () => cities.map(({ id }) => ({ city: id }));

export const size = shareImageSize;

const TOWERS = 5;
/** The start screen takes its photos from there where a city has none of its own, see scripts/hero.ts. */
const USGS = "Photos: USGS";

export default async function Image({ params }: Props) {
  const city = findCity((await params).city);
  if (!city) return shareImage({ headline: site.tagline });
  const headline = `What's being built in ${city.name}?`;
  if (hasStories(city.id)) return photoShareImage({ headline, story: storiesOf(city.id)[0], credit: city.photoCredit ?? USGS });
  const { buildings, biggest } = await cityOverview(city.id);
  const sizes = biggest.pages.slice(0, TOWERS).map(({ main }) => main[biggest.unit]!);
  return shareImage({ context: city.country, headline, note: plural(buildings, "new building"), sizes, unit: biggest.unit, subject: false });
}
