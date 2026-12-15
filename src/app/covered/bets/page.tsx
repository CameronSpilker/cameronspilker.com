import Link from "next/link";
import { covered as copy } from "@/content/covered";
import { chips, signedChips } from "@/lib/covered/lines";
import { findSlate, SPORTS } from "@/lib/covered/slates";
import { betStats, breakdown, filterBets, netSeries, newestFirst, runningNet, type BetFilter, type Pick, type Stats } from "@/lib/covered/stats";
import type { BetStatus } from "@/lib/covered/types";
import { isAdminEmail } from "@/lib/covered/server/db";
import { myBets } from "@/lib/covered/server/store";
import { CoveredChrome } from "@/components/covered/CoveredChrome";
import { BetStub } from "@/components/covered/BetStub";
import { BetLog } from "@/components/covered/BetLog";
import { Sparkline } from "@/components/covered/Sparkline";
import { requireProfile } from "../session";

export const dynamic = "force-dynamic";

type Query = { league?: string; sport?: string; pick?: string; result?: string; view?: string };

const PICKS: Pick[] = ["fav", "dog"];
const RESULTS: BetStatus[] = ["won", "lost", "push", "open"];

/**
 * Lifetime stats: every bet you have made in every league, with filters for
 * league, sport, favourite or underdog, and result. Filters live in the URL,
 * so a view can be bookmarked and the back button undoes one.
 */
export default async function MyBetsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const user = await requireProfile("/covered/bets");
  const query = await searchParams;
  const all = (await myBets(user.id)).map((b) => ({ ...b, sport: findSlate(b.slate)?.sport ?? "other", kickoff: b.game.kickoff }));
  const t = copy.myBets;
  const f = t.filters;

  const leagues = [...new Map(all.map((b) => [b.leagueCode, b.leagueName])).entries()];
  const sports = [...new Set(all.map((b) => b.sport))];
  const filter: BetFilter = {
    league: leagues.some(([code]) => code === query.league) ? query.league : undefined,
    sport: sports.includes(query.sport ?? "") ? query.sport : undefined,
    pick: PICKS.includes(query.pick as Pick) ? (query.pick as Pick) : undefined,
    result: RESULTS.includes(query.result as BetStatus) ? (query.result as BetStatus) : undefined,
  };
  const shown = filterBets(all, filter);
  const stats = betStats(shown);
  const line = netSeries(shown);
  const active = Object.values(filter).some(Boolean);
  const sizes = new Set(shown.map((b) => b.startingChips));

  const view: "log" | "tickets" = query.view === "tickets" ? "tickets" : "log";
  const running = runningNet(shown);
  const note = (b: (typeof all)[number]) => (leagues.length > 1 ? `${b.leagueName} · ${findSlate(b.slate)?.short ?? ""}` : undefined);

  const href = (change: Partial<BetFilter> & { view?: string }) => {
    const next = { ...filter, view: view === "log" ? undefined : view, ...change };
    const qs = new URLSearchParams(Object.entries(next).filter((e): e is [string, string] => Boolean(e[1])));
    return qs.size ? `/covered/bets?${qs}` : "/covered/bets";
  };
  const leagueName = (code: string) => leagues.find(([c]) => c === code)?.[1] ?? code;
  const sportName = (key: string) => SPORTS[key] ?? key;

  const rows: { label: string; key: keyof BetFilter; options: [string | undefined, string][] }[] = [
    { label: f.league, key: "league", options: [[undefined, f.all], ...leagues] },
    { label: f.sport, key: "sport", options: [[undefined, f.all], ...sports.map((s): [string, string] => [s, sportName(s)])] },
    { label: f.pick, key: "pick", options: [[undefined, f.all], ["fav", f.fav], ["dog", f.dog]] },
    { label: f.result, key: "result", options: [[undefined, f.all], ...RESULTS.map((r): [string, string] => [r, copy.bets[r]])] },
  ];

  return (
    <>
      <CoveredChrome user={user} admin={isAdminEmail(user.email)} />
      <main className="mx-auto w-full max-w-2xl px-4 pt-4 pb-16 sm:px-6 sm:pt-8">
        <h1 className="cv-wide text-3xl uppercase">{t.title}</h1>
        <p className="mt-1 text-sm text-[var(--cv-dim)]">{t.lede}</p>

        <nav className="mt-5 space-y-2.5" aria-label={t.title}>
          {rows.map((row) => (
            <div key={row.key} className="flex items-center gap-3">
              <span className="cv-label w-14 shrink-0">{row.label}</span>
              <div className="-mr-4 flex gap-1.5 overflow-x-auto pr-4 pb-0.5 sm:mr-0 sm:flex-wrap sm:pr-0">
                {row.options.map(([value, label]) => (
                  <Link
                    key={value ?? "all"}
                    href={href({ [row.key]: value })}
                    aria-current={filter[row.key] === value ? "true" : undefined}
                    className="cv-filter"
                    scroll={false}
                  >
                    {label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
          {active && (
            <Link href={href({ league: undefined, sport: undefined, pick: undefined, result: undefined })} className="cv-label inline-block pt-1 underline hover:text-[var(--cv-text)]" scroll={false}>
              {f.clear}
            </Link>
          )}
        </nav>

        <section className="mt-6">
          {/* On the narrowest phones the pills drop under the number instead of pushing off the side. */}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="cv-label">{t.net}</p>
              <p className={`cv-wide text-[2.75rem] leading-none min-[380px]:text-[3.25rem] ${tone(stats.net)}`}>{stats.net === 0 ? "0" : signedChips(stats.net)}</p>
            </div>
            <div className="flex flex-wrap items-end gap-1.5 min-[380px]:flex-col">
              <span className="cv-pill">
                {t.recordLabel} {t.record(stats.wins, stats.losses, stats.pushes)}
              </span>
              <span className="cv-pill">
                {t.winRate} {stats.winRate === null ? t.none : `${stats.winRate}%`}
              </span>
              <span
                className={`cv-pill ${stats.roi === null || stats.roi === 0 ? "" : stats.roi > 0 ? "bg-[var(--cv-win-solid)] text-white" : "bg-[var(--cv-loss-solid)] text-white"}`}
                title={t.roiHint}
              >
                {t.roi} {stats.roi === null ? t.none : `${stats.roi > 0 ? "+" : stats.roi < 0 ? "−" : ""}${Math.abs(stats.roi)}%`}
              </span>
            </div>
          </div>
          {line.length > 0 ? (
            <div className="mt-3">
              <Sparkline start={0} points={line} />
            </div>
          ) : (
            <p className="mt-3 text-xs text-[var(--cv-dim)]">{t.netEmpty}</p>
          )}
          <Tiles stats={stats} />
          {sizes.size > 1 && <p className="mt-2 text-xs text-[var(--cv-dim)]">{t.mixed}</p>}
        </section>

        {!filter.league && leagues.length > 1 && (
          <Breakdown title={t.byLeague} rows={breakdown(shown, (b) => b.leagueCode)} name={leagueName} href={(k) => href({ league: k })} />
        )}
        {!filter.sport && sports.length > 1 && (
          <Breakdown title={t.bySport} rows={breakdown(shown, (b) => b.sport)} name={sportName} href={(k) => href({ sport: k })} />
        )}

        <section className="mt-8">
          <div className="flex items-center justify-between gap-3">
            <h2 className="cv-label">{t.list(shown.filter((b) => b.status !== "void").length)}</h2>
            <div className="flex gap-1.5">
              {(["log", "tickets"] as const).map((v) => (
                <Link key={v} href={href({ view: v === "log" ? undefined : v })} aria-current={view === v ? "true" : undefined} className="cv-filter" scroll={false}>
                  {t.views[v]}
                </Link>
              ))}
            </div>
          </div>
          {shown.length === 0 ? (
            <p className="cv-tile mt-3 p-4 text-sm text-[var(--cv-dim)]">{active ? t.emptyFiltered : t.empty}</p>
          ) : view === "log" ? (
            <div className="mt-3">
              <BetLog rows={newestFirst(shown).map((b) => ({ ...b, note: note(b), running: running.get(b.id) }))} />
            </div>
          ) : (
            <ul className="mt-3 space-y-3">
              {shown.map((b) => (
                <BetStub key={b.id} bet={b} game={b.game} startingChips={b.startingChips} note={note(b)} />
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}

function tone(n: number): string {
  return n > 0 ? "cv-up" : n < 0 ? "cv-down" : "";
}

function Tiles({ stats }: { stats: Stats }) {
  const t = copy.myBets;
  const tiles = [
    { label: t.tiles.bets, value: chips(stats.bets), tone: "" },
    { label: t.tiles.staked, value: chips(stats.staked), tone: "" },
    { label: t.tiles.avg, value: chips(stats.avgStake), tone: "" },
    { label: t.tiles.inPlay, value: chips(stats.inPlay), tone: "" },
    { label: t.tiles.best, value: stats.best > 0 ? signedChips(stats.best) : "0", tone: tone(stats.best) },
    { label: t.tiles.worst, value: stats.worst < 0 ? signedChips(stats.worst) : "0", tone: tone(stats.worst) },
  ];
  return (
    <dl className="mt-4 grid grid-cols-3 gap-2">
      {tiles.map((x) => (
        <div key={x.label} className="cv-tile px-3 py-2.5">
          <dt className="cv-label">{x.label}</dt>
          <dd className={`cv-wide mt-0.5 truncate text-lg ${x.tone}`}>{x.value}</dd>
        </div>
      ))}
      {stats.streak && (
        <div className="cv-tile col-span-3 flex items-center justify-between px-3 py-2.5">
          <dt className="cv-label">{t.tiles.streak}</dt>
          <dd className={`cv-wide text-lg ${stats.streak.kind === "won" ? "cv-up" : "cv-down"}`}>{t.streak(stats.streak.kind, stats.streak.n)}</dd>
        </div>
      )}
    </dl>
  );
}

/** One row per league or sport: record, return, and net, each a way into that filter. */
function Breakdown({
  title,
  rows,
  name,
  href,
}: {
  title: string;
  rows: { key: string; stats: Stats }[];
  name: (key: string) => string;
  href: (key: string) => string;
}) {
  const t = copy.myBets;
  return (
    <section className="mt-8">
      <h2 className="cv-label">{title}</h2>
      <ul className="cv-panel mt-3 divide-y divide-[var(--cv-line)]">
        {rows.map(({ key, stats }) => (
          <li key={key}>
            <Link href={href(key)} scroll={false} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 px-4 py-3">
              <span className="min-w-0">
                <span className="block truncate font-bold">{name(key)}</span>
                <span className="cv-num text-xs text-[var(--cv-dim)]">
                  {t.record(stats.wins, stats.losses, stats.pushes)} · {stats.winRate === null ? t.none : copy.league.summary.winRate(stats.winRate)}
                </span>
              </span>
              <span className="text-right">
                <span className="cv-label block text-[0.625rem]">{t.roi}</span>
                <span className="cv-num text-xs">{stats.roi === null ? t.none : `${stats.roi > 0 ? "+" : stats.roi < 0 ? "−" : ""}${Math.abs(stats.roi)}%`}</span>
              </span>
              <span className={`cv-wide w-20 text-right text-lg ${tone(stats.net)}`}>{stats.net === 0 ? "0" : signedChips(stats.net)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
