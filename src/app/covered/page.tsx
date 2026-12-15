import Link from "next/link";
import { covered as copy } from "@/content/covered";
import { currentUser } from "@/lib/covered/server/auth";
import { setupGaps } from "@/lib/covered/server/db";
import { games, isOpen } from "@/lib/covered/server/store";
import { renderTime } from "@/lib/covered/server/sync";
import { DEFAULT_SLATE, openSlates } from "@/lib/covered/slates";
import { signedChips } from "@/lib/covered/lines";
import { streakTier } from "@/lib/covered/badges";
import type { BetResult, Game } from "@/lib/covered/types";
import { CoveredChrome } from "@/components/covered/CoveredChrome";
import { ChipMark } from "@/components/covered/ChipMark";
import { SlipPreview } from "@/components/covered/SlipPreview";
import { Matchup } from "@/components/covered/Matchup";
import { BetStub } from "@/components/covered/BetStub";
import { BadgedAvatar, LeaderChip, StreakChip, StreakPill } from "@/components/covered/Badges";
import { ArrowRight } from "@/components/covered/Icons";
import { LocalTime } from "@/components/covered/LocalTime";

export const dynamic = "force-dynamic";

/** Avatar colours for the sample league, one per row. */
const SAMPLE_COLORS = ["ba0c2f", "1f5fbf", "154733", "ff7f00", "4b2e83"];

/**
 * The one page anyone can see: what Covered is, shown with the app's own
 * pieces rather than described, and a way in for the invited. The league and
 * the bet are examples and say so; the game under the last call to action is
 * the next real one on the board, when there is one.
 */
export default async function CoveredLanding({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const gaps = setupGaps();
  const user = gaps.length ? null : await currentUser().catch(() => null);
  const t = copy.landing;
  const now = renderTime();
  const next = gaps.includes("COVERED_DATABASE_URL") ? null : ((await games(DEFAULT_SLATE).catch(() => [])).find((g) => isOpen(g)) ?? null);
  const message = error === "invite" ? t.denied : error === "signin" ? t.signInFailed : null;

  const cta = user ? (
    <Link href="/covered/home" className="cv-btn">
      {t.open}
    </Link>
  ) : gaps.length ? (
    <p className="cv-label">{t.notSetUp}</p>
  ) : (
    <a href="/covered/auth/google" className="cv-btn">
      <GoogleG />
      {t.signIn}
    </a>
  );

  const ex = t.example;
  const pre: Game = { ...ex.game, state: "pre", homeScore: null, awayScore: null };
  const final: Game = { ...ex.game, state: "post", homeScore: ex.final.home, awayScore: ex.final.away };
  const stub = { id: "example", side: "home" as const, line: ex.game.homeLine, stake: ex.stake, status: "won" as const, paid: ex.stake * 2 };

  return (
    <>
      <CoveredChrome user={user} bar={false} />
      <main className="mx-auto w-full max-w-5xl px-4 pt-10 pb-16 sm:px-6 sm:pt-16">
        {/* The pitch, beside a league in full swing. */}
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <p className="cv-label">{t.kicker}</p>
            <h1 className="cv-wordmark mt-3 text-[3.25rem] leading-[0.9] text-[var(--cv-text)] min-[381px]:text-6xl sm:text-8xl">{t.title}</h1>
            <p className="mt-5 max-w-md text-lg text-[var(--cv-dim)]">{t.lede}</p>
            {message && (
              <p className="mt-6 max-w-md rounded-xl border border-[var(--cv-line)] bg-[var(--cv-panel)] p-4 text-sm">{message}</p>
            )}
            <div className="mt-7 flex flex-wrap items-center gap-3">{cta}</div>
            {!user && !gaps.length && <p className="mt-3 text-sm text-[var(--cv-dim)]">{t.inviteNote}</p>}
          </div>
          <SampleTable />
        </div>

        {/* One bet, with the board's own game card, slip and ticket. */}
        <section className="mt-20">
          <h2 className="cv-wordmark text-3xl sm:text-4xl">{ex.title}</h2>
          <p className="mt-2 text-[var(--cv-dim)]">{ex.intro}</p>
          <ol className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-5">
            {ex.steps.map((s, i) => (
              <li key={s.n} className="flex min-w-0 flex-col gap-4">
                <div className="flex items-start gap-3">
                  <span className="cv-wide grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--cv-gold)] text-lg text-[var(--cv-ink)]">
                    {s.n}
                  </span>
                  <div>
                    <h3 className="text-lg leading-tight font-extrabold">{s.title}</h3>
                    <p className="mt-1 text-sm text-[var(--cv-dim)]">{s.body}</p>
                  </div>
                </div>
                <div aria-hidden="true" className="pointer-events-none">
                  {i === 0 && (
                    <div className="cv-panel overflow-hidden">
                      <p className="cv-label px-3.5 pt-3">{ex.game.round}</p>
                      <Matchup game={pre} />
                      <div className="px-3.5 pt-4 pb-3.5">
                        <span className="cv-bet min-h-12 text-base">{copy.game.bet}</span>
                      </div>
                    </div>
                  )}
                  {i === 1 && <SlipPreview game={pre} stake={ex.stake} tilt={false} />}
                  {i === 2 && (
                    <ul>
                      <BetStub bet={stub} game={final} startingChips={1000} note={ex.game.round} />
                    </ul>
                  )}
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-xs text-[var(--cv-dim)]">{copy.game.chanceNote}</p>
        </section>

        {/* The badges, big. */}
        <section className="mt-20">
          <h2 className="cv-wordmark text-3xl sm:text-4xl">{t.badges.title}</h2>
          <p className="mt-2 max-w-xl text-[var(--cv-dim)]">{t.badges.intro}</p>
          <ul className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {t.badges.items.map((b) => (
              <li key={b.key} className="cv-panel flex flex-col items-center p-5 text-center">
                <span className="grid h-32 place-items-center" aria-hidden="true">
                  {b.key === "leader" ? (
                    <LeaderChip size={124} />
                  ) : (
                    <StreakChip tier={b.key} n={b.key === "warm" ? 3 : b.key === "hot" ? 5 : 10} size={b.key === "fire" ? 128 : b.key === "hot" ? 120 : 112} />
                  )}
                </span>
                <h3 className="cv-wide mt-3 text-lg uppercase">{b.name}</h3>
                <p className="mt-1 text-sm text-[var(--cv-dim)]">{b.rule}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* The rules that matter, in three lines. */}
        <section className="mt-20 grid gap-3 sm:grid-cols-3">
          {t.rules.map((r) => (
            <div key={r.title} className="cv-panel p-5">
              <h3 className="text-lg leading-tight font-extrabold">{r.title}</h3>
              <p className="mt-1.5 text-sm text-[var(--cv-dim)]">{r.body}</p>
            </div>
          ))}
        </section>

        {/* The way in, with the next real game when there is one. */}
        <section className="mt-20 grid grid-cols-1 items-center gap-8 lg:grid-cols-[1fr_1fr]">
          <div>
            <ChipMark size={52} />
            <h2 className="cv-wordmark mt-4 text-4xl leading-[0.95] sm:text-5xl">{t.finalTitle}</h2>
            <p className="mt-3 max-w-md text-lg text-[var(--cv-dim)]">{t.finalBody}</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">{cta}</div>
            <div className="mt-6">
              <p className="cv-label">{t.sports}</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {openSlates(now).map((s) => (
                  <li key={s.key} className="cv-pill">
                    {s.label}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          {next && (
            <div>
              <p className="cv-label mb-2 flex items-center gap-2">
                {t.upNext} <ArrowRight size={11} />
              </p>
              <div className="cv-panel overflow-hidden pb-4">
                <p className="cv-num px-3.5 pt-3 text-xs text-[var(--cv-dim)]">
                  {next.round.split(" · ")[0]} · <LocalTime iso={next.kickoff} />
                </p>
                <Matchup game={next} />
              </div>
            </div>
          )}
        </section>

        <p className="mt-14 text-center text-xs text-[var(--cv-dim)]">{t.playMoney}</p>
      </main>
    </>
  );
}

/** A made up league in full swing, labelled as an example: the crown, the flames and the form. */
function SampleTable() {
  const t = copy.landing.table;
  return (
    <div className="cv-panel mx-auto w-full max-w-md -rotate-1 p-5 shadow-[0_6px_0_rgba(0,0,0,0.3)]" aria-label={`${t.example}: ${t.label}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="cv-label">{t.label}</p>
        <span className="cv-num rounded-full border border-[var(--cv-dim)] px-2 text-[0.625rem] font-bold text-[var(--cv-dim)] uppercase">
          {t.example}
        </span>
      </div>
      <ol className="mt-3 divide-y divide-[var(--cv-line)]">
        {t.rows.map((r, i) => {
          const badge = { streak: r.badge.streak, tier: streakTier(r.badge.streak), leader: r.badge.leader };
          return (
            <li key={r.name} className="grid grid-cols-[1rem_2.5rem_minmax(0,1fr)] items-center gap-x-4 py-3">
              <span className="cv-wide text-right text-base text-[var(--cv-dim)]">{i + 1}</span>
              <BadgedAvatar badge={badge} userId={`sample-${i}`} avatarAt={null} name={r.name} color={SAMPLE_COLORS[i]} size={40} />
              <span className="min-w-0">
                <span className="flex items-start justify-between gap-3">
                  <span className="min-w-0 leading-snug">
                    <span className="font-extrabold break-words">{r.name}</span>{" "}
                    <StreakPill badge={badge} className="ml-0.5 inline-block align-[1px]" />
                  </span>
                  <span className={`cv-wide shrink-0 text-base leading-snug ${r.profit > 0 ? "cv-up" : "cv-down"}`}>{signedChips(r.profit)}</span>
                </span>
                <span className="mt-1.5 flex items-center gap-1">
                  {r.form.map((f, k) => (
                    <span
                      key={k}
                      title={copy.bets[f as BetResult]}
                      className="h-2.5 w-2.5 rounded-[3px]"
                      style={{
                        backgroundColor: f === "won" ? "var(--cv-win-solid)" : f === "lost" ? "var(--cv-loss-solid)" : "var(--cv-push)",
                      }}
                    />
                  ))}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function GoogleG() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z" />
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8l3.7-2.8z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z" />
    </svg>
  );
}
