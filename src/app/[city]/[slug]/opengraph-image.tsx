import { findCity } from "@/cities";
import { findArea, findPage } from "@/cities/project-store";
import { shareImage, shareImageSize } from "@/features/pages/share-image";
import { biggestPages, neighborsOf } from "@/features/pages/towers";
import { stageLabel } from "@/lib/describe";
import { districtName } from "@/lib/place-name";
import { joinList, plural } from "@/lib/text";
import { site } from "@/site.config";

export const size = shareImageSize;
export const contentType = "image/png";

const NEIGHBORS = 3;
const TOWERS = 5;

type Props = { params: Promise<{ city: string; slug: string }> };

export default async function Image({ params }: Props) {
  const { city: cityId, slug } = await params;
  const city = findCity(cityId);
  if (!city) return shareImage({ headline: site.tagline });

  const page = await findPage(city.id, slug);
  if (page) {
    const { main } = page;
    const { unit, neighbors } = await neighborsOf(city.id, page, NEIGHBORS);
    const sizes = [page, ...neighbors.map((near) => near.page)].map((one) => one.main[unit]!);
    return shareImage({ context: districtName(city, main.district), headline: `What's being built at ${main.address}?`, note: stageLabel(main), sizes, unit });
  }

  const found = await findArea(city.id, slug);
  if (!found) return shareImage({ headline: site.tagline });
  const { unit, pages } = biggestPages(found.pages, TOWERS);
  return shareImage({
    context: city.name,
    headline: `What's being built in ${joinList(found.area.parts)}?`,
    note: plural(found.area.buildings, "new building"),
    sizes: pages.map(({ main }) => main[unit]!),
    unit,
    subject: false,
  });
}
