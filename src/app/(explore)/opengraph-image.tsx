import { defaultCity } from "@/cities";
import { photoShareImage, shareImageSize } from "@/features/pages/share-image";
import { firstStories } from "@/features/start/stories";
import { site } from "@/site.config";

export const size = shareImageSize;
export const contentType = "image/jpeg";
export const alt = `${site.name}: ${site.tagline}`;

export default function Image() {
  return photoShareImage({ headline: site.tagline, story: firstStories[1], credit: defaultCity.photoCredit });
}
