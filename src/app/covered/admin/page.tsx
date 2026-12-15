import { covered as copy } from "@/content/covered";
import { formatLine } from "@/lib/covered/lines";
import Link from "next/link";
import { DEFAULT_SLATE, findSlate, SLATES } from "@/lib/covered/slates";
import { games as loadGames } from "@/lib/covered/server/store";
import { CoveredChrome } from "@/components/covered/CoveredChrome";
import { LocalTime } from "@/components/covered/LocalTime";
import { SyncButton } from "@/components/covered/SyncButton";
import { adminLineAction, adminResultAction } from "../actions";
import { requireAdmin } from "../session";

export const dynamic = "force-dynamic";

/** For the people in COVERED_ADMINS: fix what the feed gets wrong. */
export default async function AdminPage({ searchParams }: { searchParams: Promise<{ slate?: string }> }) {
  const user = await requireAdmin();
  const slate = findSlate((await searchParams).slate ?? "")?.key ?? DEFAULT_SLATE;
  const games = await loadGames(slate);
  const t = copy.admin;
  return (
    <>
      <CoveredChrome user={user} here="admin" />
      <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="cv-wordmark text-4xl">{t.title}</h1>
        <p className="mt-2 text-[var(--cv-dim)]">{t.body}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <SyncButton />
          <Link href="/covered/admin/report" className="cv-btn-ghost">
            {t.reportLink}
          </Link>
        </div>
        <nav className="mt-6 flex flex-wrap gap-2" aria-label={t.slates}>
          {SLATES.map((s) => (
            <Link key={s.key} href={`/covered/admin?slate=${s.key}`} className="cv-filter" aria-current={s.key === slate ? "true" : undefined}>
              {s.short}
            </Link>
          ))}
        </nav>
        {games.length === 0 && <p className="mt-6 text-sm text-[var(--cv-dim)]">{copy.game.none}</p>}
        <ul className="mt-8 space-y-3">
          {games.map((g) => (
            <li key={g.id} className="cv-panel space-y-3 p-4 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="font-bold">{copy.home.matchup(g.away?.short ?? copy.game.tbd, g.home?.short ?? copy.game.tbd)}</span>
                <span className="cv-num text-[var(--cv-dim)]">
                  <LocalTime iso={g.kickoff} /> · {g.state}
                  {g.homeLine !== null && ` · ${g.home?.abbr ?? ""} ${formatLine(g.homeLine)}`}
                  {g.homeScore !== null && ` · ${g.awayScore}-${g.homeScore}`}
                </span>
              </div>
              <form action={adminLineAction} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="game" value={g.id} />
                <label className="cv-label w-24">{t.line}</label>
                <input name="line" defaultValue={g.homeLine ?? ""} className="cv-input cv-num w-24" inputMode="decimal" />
                <button className="cv-btn-ghost">{t.setLine}</button>
                {g.lineManual && (
                  <button name="clear" value="1" className="cv-btn-ghost">
                    {t.clearLine}
                  </button>
                )}
              </form>
              <form action={adminResultAction} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="game" value={g.id} />
                <label className="cv-label w-24">{t.score}</label>
                <input
                  name="away"
                  placeholder={g.away?.abbr ?? "Away"}
                  defaultValue={g.awayScore ?? ""}
                  className="cv-input cv-num w-20"
                  inputMode="numeric"
                />
                <input
                  name="home"
                  placeholder={g.home?.abbr ?? "Home"}
                  defaultValue={g.homeScore ?? ""}
                  className="cv-input cv-num w-20"
                  inputMode="numeric"
                />
                <button className="cv-btn-ghost">{t.setScore}</button>
                <button name="void" value="1" className="cv-btn-ghost">
                  {t.voidGame}
                </button>
                {g.resultManual && (
                  <button name="clear" value="1" className="cv-btn-ghost">
                    {t.clearResult}
                  </button>
                )}
              </form>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
