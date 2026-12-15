import Link from "next/link";
import { covered as copy } from "@/content/covered";
import { chips, signedChips } from "@/lib/covered/lines";
import { Avatar } from "./Avatar";

/** You are the name in the accent colour, as you are the accent line on the chart. */

export type StandingRow = {
  rank: number;
  userId: string;
  username: string | null;
  displayName: string;
  avatarAt: string | null;
  favTeamLogo: string | null;
  balance: number;
  inPlay: number;
  profit: number;
  rebuys: number;
  wins: number;
  losses: number;
  me: boolean;
};

export function Standings({ league, rows }: { league: string; rows: StandingRow[] }) {
  const t = copy.league;
  return (
    <ol className="divide-y divide-[var(--cv-line)]">
      {rows.map((r) => (
        <li key={r.userId} className={`flex items-center gap-3 py-2.5 ${r.me ? "text-[var(--cv-text)]" : ""}`}>
          <span className="cv-num w-5 text-right text-sm text-[var(--cv-dim)]">{r.rank}</span>
          <Avatar userId={r.userId} avatarAt={r.avatarAt} name={r.displayName} size={32} />
          <div className="min-w-0 flex-1">
            <Link
              href={r.username ? `/covered/l/${league}/p/${r.username}` : "#"}
              className="flex items-center gap-1.5 font-semibold hover:underline"
            >
              <span className={`truncate ${r.me ? "text-[var(--cv-accent)]" : ""}`}>{r.displayName}</span>
              {r.favTeamLogo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={r.favTeamLogo} alt="" width={16} height={16} className="h-4 w-4 object-contain" />
              )}
            </Link>
            <p className="cv-num text-xs text-[var(--cv-dim)]">
              {chips(r.balance + r.inPlay)} · {r.wins}-{r.losses}
              {r.rebuys > 0 && ` · ${t.rebought}`}
            </p>
          </div>
          <span className={`cv-num font-bold ${r.profit > 0 ? "cv-up" : r.profit < 0 ? "cv-down" : "text-[var(--cv-dim)]"}`}>
            {signedChips(r.profit)}
          </span>
        </li>
      ))}
    </ol>
  );
}
