import { transmog as copy } from "@/content/transmog";
import { SHARE_SIZE, shareCard } from "@/components/transmog/ShareCard";

/** The card a pasted /transmog link shows, under twitter:image for the apps that read only that tag: the name, what it does, and the character pane. */
export const alt = copy.share.alt;
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default function Image() {
  return shareCard();
}
