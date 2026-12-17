import { covered as copy } from "@/content/covered";
import { setupGaps } from "@/lib/covered/server/db";
import { leagueByInvite } from "@/lib/covered/server/store";
import { SHARE_SIZE, shareCard } from "@/components/covered/ShareCard";

/**
 * The card for an invite link, with the league's name on it. The name is no
 * secret from someone holding the link: the page it opens says it too. A link
 * that does not work gets the plain Covered card.
 */
export const alt = copy.share.alt;
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ invite: string }> }) {
  const { invite } = await params;
  const league =
    setupGaps().length === 0 && /^[a-z0-9]{1,24}$/.test(invite) ? await leagueByInvite(invite).catch(() => null) : null;
  return league ? shareCard({ kicker: copy.share.invited, line: league.name }) : shareCard({ line: copy.share.headline });
}
