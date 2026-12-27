import Link from "next/link";
import type { liveGames } from "@/content/games";

/** One game, as a card. Shared by the homepage section and `/games`, like `ToolCard`. */
export function GameCard({ game }: { game: (typeof liveGames)[number] }) {
  const href = `/games/${game.slug}`;
  const className = "glass group block h-full rounded-[28px] p-6 transition-transform hover:-translate-y-0.5";
  const body = (
    <>
      <p className="text-xs font-semibold text-accent">{game.label}</p>
      <p className="mt-2 text-xl font-bold tracking-tight text-bright">{game.name}</p>
      <p className="mt-2 text-sm leading-relaxed">{game.description}</p>
      <p className="mt-4 text-sm font-semibold text-accent">
        Play <span aria-hidden="true" className="inline-block transition-transform group-hover:translate-x-0.5">&rarr;</span>
      </p>
    </>
  );

  // A game from another project needs a full page load, which `Link` would try to avoid.
  return "separate" in game ? (
    <a href={href} className={className}>
      {body}
    </a>
  ) : (
    <Link href={href} className={className}>
      {body}
    </Link>
  );
}
