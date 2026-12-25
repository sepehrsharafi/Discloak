import { cities } from "@/cities";
import { shareImage, shareImageSize } from "@/features/pages/share-image";
import { world } from "@/features/pages/world";
import { plural } from "@/lib/text";

export const size = shareImageSize;
export const contentType = "image/png";

export default async function Image() {
  const { buildings, tallest } = await world();
  return shareImage({
    context: `${cities.length} cities`,
    headline: "What's being built in your city?",
    note: plural(buildings, "new building"),
    sizes: tallest.slice(0, 5).map(({ main }) => main.floors!),
    subject: false,
  });
}
