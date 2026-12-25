import { findArea, findPage } from "@/cities/project-store";
import { shareImage, shareImageSize } from "@/features/pages/share-image";
import { biggestPages, neighborsOf } from "@/features/pages/towers";
import { joinList } from "@/lib/text";
import { site } from "@/site.config";

export const size = shareImageSize;
export const contentType = "image/png";

const NEIGHBORS = 3;

type Props = { params: Promise<{ city: string; slug: string }> };

export default async function Image({ params }: Props) {
  const { city, slug } = await params;
  const page = await findPage(city, slug);
  if (page) {
    const { unit, neighbors } = await neighborsOf(city, page, NEIGHBORS);
    const sizes = [page, ...neighbors.map((near) => near.page)].map(({ main }) => main[unit]!);
    return shareImage(`What's being built at ${page.main.address}?`, sizes, unit);
  }
  const found = await findArea(city, slug);
  if (!found) return shareImage(site.tagline, []);
  const { unit, pages } = biggestPages(found.pages, NEIGHBORS + 1);
  return shareImage(`What's being built in ${joinList(found.area.parts)}?`, pages.map(({ main }) => main[unit]!), unit);
}
