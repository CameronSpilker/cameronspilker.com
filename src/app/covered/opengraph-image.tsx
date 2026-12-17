import { covered as copy } from "@/content/covered";
import { SHARE_SIZE, shareCard } from "@/components/covered/ShareCard";

/** The card for every Covered link, invites included: the wordmark and what it is. */
export const alt = copy.share.alt;
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default function Image() {
  return shareCard();
}
