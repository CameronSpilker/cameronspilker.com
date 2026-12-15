import Link from "next/link";
import { covered as copy } from "@/content/covered";
import { chips, signedChips } from "@/lib/covered/lines";
import type { BetResult } from "@/lib/covered/types";
import type { Badge } from "@/lib/covered/badges";
import { BadgedAvatar, StreakPill } from "./Badges";

export type StandingRow = {
  rank: number;
  userId: string;
  username: string | null;
  displayName: string;
  avatarAt: string | null;
  favTeamLogo: string | null;
  favTeamColor: string | null;
  balance: number;
  inPlay: number;
  profit: number;
  rebuys: number;
  wins: number;
  losses: number;
  /** Results of the last few settled bets, oldest first. */
  form: BetResult[];
  me: boolean;
  /** A flame chip for a run of covers, a crown for the chip leader. */
  badge?: Badge;
};

const PODIUM = [
  { place: 1, ring: "#e8b84a", height: "h-24" },
  { place: 2, ring: "#c9ccd1", height: "h-16" },
  { place: 3, ring: "#c98a4b", height: "h-12" },
];

/**
 * The top three on blocks, gold, silver and bronze, straight on the felt.
 * Second stands on the left and third on the right, as podiums do.
 */
export function Podium({ league, rows }: { league: string; rows: StandingRow[] }) {
  const top = rows.slice(0, 3);
  if (top.length < 2) return null;
  const order = [top[1], top[0], top[2]].filter(Boolean);
  return (
    <div className="flex items-end justify-center gap-2 px-2">
      {order.map((r) => {
        const p = PODIUM[Math.min(2, r.rank - 1)];
        return (
          <Link key={r.userId} href={profileHref(league, r)} className="flex w-1/3 max-w-36 flex-col items-center text-center">
            <span className="rounded-full p-[3px]" style={{ backgroundColor: p.ring }}>
              <BadgedAvatar
                badge={r.badge}
                userId={r.userId}
                avatarAt={r.avatarAt}
                name={r.displayName}
                color={r.favTeamColor}
                size={r.rank === 1 ? 60 : 50}
              />
            </span>
            <span className={`mt-1.5 w-full truncate text-sm font-extrabold ${r.me ? "text-[var(--cv-gold)]" : ""}`}>{first(r.displayName)}</span>
            <span className={`cv-num text-xs font-bold ${tone(r.profit)}`}>{signedChips(r.profit)}</span>
            <span
              className={`cv-wide mt-2 grid w-full place-items-center rounded-t-xl text-3xl text-[var(--cv-ink)] ${p.height}`}
              style={{ backgroundColor: p.ring }}
            >
              {r.rank}
            </span>
          </Link>
        );
      })}
    </div>
  );
}

/**
 * Everyone, ranked by chips won on settled bets. Each row shows recent form
 * as squares and how far up or down they are as a bar from the centre line,
 * all on one scale, so the gaps between people are as easy to read as the
 * order.
 */
export function Standings({ league, rows }: { league: string; rows: StandingRow[] }) {
  const t = copy.league;
  const scale = Math.max(1, ...rows.map((r) => Math.abs(r.profit)));
  return (
    <div>
      <div className="cv-label grid grid-cols-[1rem_2.25rem_1fr_3.5rem_4rem] max-[380px]:grid-cols-[1rem_2.25rem_1fr_4rem] gap-2.5 pb-1 text-[0.625rem]">
        <span />
        <span />
        <span>{t.lastFive}</span>
        <span className="text-center tracking-normal whitespace-nowrap max-[380px]:hidden">{t.downUp}</span>
        <span className="text-right">{t.net}</span>
      </div>
      <ol className="divide-y divide-[var(--cv-line)]">
        {rows.map((r) => {
          const w = (Math.abs(r.profit) / scale) * 50;
          return (
            <li key={r.userId}>
              <Link
                href={profileHref(league, r)}
                className={`-mx-2 grid grid-cols-[1rem_2.25rem_1fr_3.5rem_4rem] max-[380px]:grid-cols-[1rem_2.25rem_1fr_4rem] items-center gap-2.5 rounded-lg px-2 py-2.5 hover:bg-[var(--cv-glass)] ${r.me ? "bg-[color-mix(in_srgb,var(--cv-gold)_14%,transparent)]" : ""}`}
              >
                <span className="cv-wide text-right text-base text-[var(--cv-dim)]">{r.rank}</span>
                <BadgedAvatar badge={r.badge} userId={r.userId} avatarAt={r.avatarAt} name={r.displayName} color={r.favTeamColor} size={36} />
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5">
                    {/* The narrowest phones get the first name, which fits beside a badge. */}
                    <span className="truncate font-extrabold max-[380px]:hidden">{r.displayName}</span>
                    <span className="truncate font-extrabold min-[381px]:hidden">{first(r.displayName)}</span>
                    {r.favTeamLogo && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.favTeamLogo} alt="" width={16} height={16} className="h-4 w-4 shrink-0 object-contain" />
                    )}
                  </span>
                  <span className="mt-1 flex items-center gap-1">
                    {/* On a streak, the pill says more than the squares, and fits where they were. */}
                    {r.badge?.tier && <StreakPill badge={r.badge} />}
                    {!r.badge?.tier && r.form.map((f, i) => (
                      <span
                        key={i}
                        title={copy.bets[f]}
                        className="h-2.5 w-2.5 rounded-[3px]"
                        style={{
                          backgroundColor: f === "won" ? "var(--cv-win-solid)" : f === "lost" ? "var(--cv-loss-solid)" : "var(--cv-push)",
                        }}
                      />
                    ))}
                    <span className={`cv-num ml-1 truncate text-[0.6875rem] text-[var(--cv-dim)] ${r.badge?.tier ? "max-sm:hidden" : ""}`}>
                      {chips(r.balance + r.inPlay)}
                    </span>
                    {r.rebuys > 0 && (
                      <span className="cv-num shrink-0 rounded-full border border-[var(--cv-text)] px-1.5 text-[0.5625rem] font-bold uppercase">
                        {t.rebought}
                      </span>
                    )}
                  </span>
                </span>
                {/* The narrowest phones drop the bar: the number beside it says the same. */}
                <span className="relative h-5 max-[380px]:hidden" aria-hidden="true">
                  <span className="absolute inset-y-0 left-1/2 border-l border-[var(--cv-dim)]" />
                  {r.profit !== 0 && (
                    <span
                      className={`absolute top-1 bottom-1 ${r.profit > 0 ? "left-1/2 rounded-r" : "right-1/2 rounded-l"}`}
                      style={{
                        width: `${Math.max(3, w)}%`,
                        backgroundColor: r.profit > 0 ? "var(--cv-win-solid)" : "var(--cv-loss-solid)",
                      }}
                    />
                  )}
                </span>
                <span className={`cv-wide text-right text-base ${tone(r.profit)}`}>{r.profit === 0 ? "0" : signedChips(r.profit)}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function tone(n: number) {
  return n > 0 ? "cv-up" : n < 0 ? "cv-down" : "text-[var(--cv-dim)]";
}

function first(name: string) {
  return name.split(" ")[0];
}

function profileHref(league: string, r: Pick<StandingRow, "username">) {
  return r.username ? `/covered/l/${league}/p/${r.username}` : `/covered/l/${league}`;
}
