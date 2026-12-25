import { defaultCity } from "@/cities";
import { photoShareImage, shareImageSize } from "@/features/pages/share-image";
import { firstStories } from "@/features/start/stories";
import { site } from "@/site.config";

export const size = shareImageSize;
export const contentType = "image/jpeg";

export default function Image() {
  return photoShareImage({ headline: `What is ${site.name}?`, story: firstStories[2], credit: defaultCity.photoCredit });
}
