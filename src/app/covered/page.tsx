import Link from "next/link";
import { covered as copy } from "@/content/covered";
import { currentUser } from "@/lib/covered/server/auth";
import { setupGaps } from "@/lib/covered/server/db";
import { games, isOpen } from "@/lib/covered/server/store";
import { DEFAULT_SLATE } from "@/lib/covered/slates";
import { CoveredChrome } from "@/components/covered/CoveredChrome";
import { ChipMark } from "@/components/covered/ChipMark";
import { SlipPreview } from "@/components/covered/SlipPreview";

export const dynamic = "force-dynamic";

/** The one page anyone can see: what Covered is, and a way in for the invited. */
export default async function CoveredLanding({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const gaps = setupGaps();
  const user = gaps.length ? null : await currentUser().catch(() => null);
  const t = copy.landing;
  const next = gaps.includes("COVERED_DATABASE_URL") ? null : ((await games(DEFAULT_SLATE).catch(() => [])).find((g) => isOpen(g)) ?? null);
  const message = error === "invite" ? t.denied : error === "signin" ? t.signInFailed : null;

  return (
    <>
      <CoveredChrome user={user} />
      <main className="mx-auto w-full max-w-5xl px-4 pt-12 pb-20 sm:px-6 sm:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <p className="cv-label">{t.kicker}</p>
            <h1 className="cv-wordmark mt-3 text-6xl leading-[0.9] text-[var(--cv-text)] sm:text-8xl">{t.title}</h1>
            <p className="mt-6 max-w-md text-lg text-[var(--cv-dim)]">{t.lede}</p>

            {message && (
              <p className="mt-6 max-w-md rounded-xl border border-[var(--cv-line)] bg-[var(--cv-panel)] p-4 text-sm">{message}</p>
            )}

            <div className="mt-8 flex flex-wrap items-center gap-3">
              {user ? (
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
              )}
            </div>
          </div>

          <SlipPreview game={next} />
        </div>

        <ol className="mt-20 grid gap-4 sm:grid-cols-3">
          {t.steps.map((s) => (
            <li key={s.n} className="cv-panel p-5">
              <span className="cv-num text-3xl font-bold text-[var(--cv-accent)]">{s.n}</span>
              <h2 className="mt-2 text-lg font-bold">{s.title}</h2>
              <p className="mt-1 text-sm text-[var(--cv-dim)]">{s.body}</p>
            </li>
          ))}
        </ol>

        <section className="cv-panel mt-4 flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
          <ChipMark size={44} />
          <div>
            <p className="cv-label">{t.leagues}</p>
            <p className="text-lg font-bold">{t.leaguesTitle}</p>
            <p className="text-sm text-[var(--cv-dim)]">{t.leaguesBody}</p>
          </div>
        </section>

        <p className="mt-10 text-center text-xs text-[var(--cv-dim)]">{t.playMoney}</p>
      </main>
    </>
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
