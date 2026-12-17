import { covered as copy } from "@/content/covered";
import { SHARE_SIZE, shareCard } from "@/components/covered/ShareCard";

/** The same card under twitter:image, for the apps that read only that tag. */
export const alt = copy.share.alt;
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default function Image() {
  return shareCard();
}
