import { shareImage, shareImageSize } from "@/features/pages/share-image";
import { site } from "@/site.config";

export const size = shareImageSize;
export const contentType = "image/png";
export const alt = site.tagline;

export default function Image() {
  return shareImage(site.tagline, []);
}
