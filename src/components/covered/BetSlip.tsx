"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { covered as copy } from "@/content/covered";
import { chips, coverRule, formatLine, sideLine } from "@/lib/covered/lines";
import type { Game, Side } from "@/lib/covered/types";
import { placeBetAction } from "@/app/covered/actions";
import { Chip } from "./ChipMark";
import { TeamLogo } from "./TeamLogo";
import { LocalTime } from "./LocalTime";

/**
 * The bet slip. It says, in chips and in words, exactly what happens either
 * way before anything is placed: what has to happen on the field, what comes
 * back on a win, and what is lost otherwise.
 */
export function BetSlip({
  league,
  game,
  side: initialSide,
  balance,
  onClose,
}: {
  league: string;
  game: Game;
  side: Side;
  balance: number;
  onClose: () => void;
}) {
  const router = useRouter();
  const s = copy.slip;
  const [side, setSide] = useState<Side>(initialSide);
  const [homeLine, setHomeLine] = useState(game.homeLine ?? 0);
  const [stake, setStake] = useState(() => Math.min(balance, Math.max(1, Math.round(balance * 0.1))));
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<number | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const team = side === "home" ? game.home! : game.away!;
  const line = sideLine(homeLine, side);
  const rule = coverRule(team.short, line);
  const valid = Number.isInteger(stake) && stake >= 1 && stake <= balance;
  const pick = `${team.short} ${formatLine(line)}`;

  function place() {
    setError(null);
    start(async () => {
      const res = await placeBetAction({ league, gameId: game.id, side, line, stake });
      if (res.ok) {
        setDone(res.balance);
        router.refresh();
        return;
      }
      if (res.error === "line_moved" && typeof res.line === "number") {
        setHomeLine(side === "home" ? res.line : -res.line);
        setError(s.errors.line_moved(formatLine(res.line)));
      } else {
        const known = s.errors[res.error as keyof typeof s.errors];
        setError(typeof known === "string" ? known : s.errors.generic);
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={s.title}>
      <button aria-label={s.cancel} className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="cv-panel relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-b-none px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-2xl sm:pt-5">
        <div aria-hidden="true" className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--cv-line)] sm:hidden" />
        <div className="flex items-center justify-between">
          <p className="cv-label">{s.title}</p>
          <button onClick={onClose} className="cv-label -mr-2 rounded-full px-3 py-2 hover:text-[var(--cv-text)]">
            {s.cancel}
          </button>
        </div>
        <p className="mt-1 text-sm text-[var(--cv-dim)]">
          {game.round} · <LocalTime iso={game.kickoff} />
        </p>

        {done !== null ? (
          <div className="py-8 text-center">
            <p className="cv-wordmark text-4xl text-[var(--cv-accent)]">{s.placed}</p>
            <p className="mt-2 text-lg font-bold">{s.placedLine(chips(stake), pick)}</p>
            <p className="cv-num mt-1 text-sm text-[var(--cv-dim)]">{s.balanceAfter(chips(done))}</p>
            <button onClick={onClose} className="cv-btn mt-6">
              {s.done}
            </button>
          </div>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {(["away", "home"] as const).map((sd) => {
                const t = sd === "home" ? game.home! : game.away!;
                return (
                  <button
                    key={sd}
                    data-picked={side === sd}
                    onClick={() => setSide(sd)}
                    className="cv-side flex items-center gap-2 p-3 text-left"
                    style={{ ["--team" as string]: t.color ? `#${t.color}` : undefined }}
                  >
                    <TeamLogo team={t} size={28} />
                    <span className="min-w-0 flex-1 truncate text-sm font-bold">
                      {/* Long names give way to the abbreviation on a phone, so the line always fits. */}
                      {t.short.length > 7 && t.abbr ? (
                        <>
                          <span className="sm:hidden">{t.abbr}</span>
                          <span className="hidden sm:inline">{t.short}</span>
                        </>
                      ) : (
                        t.short
                      )}
                    </span>
                    <span className="cv-num font-bold">{formatLine(sideLine(homeLine, sd))}</span>
                  </button>
                );
              })}
            </div>

            <p className="mt-4 text-sm">
              <span className="text-[var(--cv-dim)]">{s.winIf} </span>
              <span className="font-bold">{rule.win}</span>
            </p>
            {rule.push && <p className="mt-1 text-xs text-[var(--cv-dim)]">{rule.push}</p>}

            <div className="mt-5 flex items-center justify-between gap-3">
              <label htmlFor="cv-stake" className="text-sm text-[var(--cv-dim)]">
                {s.stake}
              </label>
              <div className="flex items-center gap-2">
                <Chip className="text-xl" />
                <input
                  id="cv-stake"
                  inputMode="numeric"
                  value={Number.isFinite(stake) ? String(stake) : ""}
                  onChange={(e) => setStake(Number(e.target.value.replace(/[^\d]/g, "")) || 0)}
                  className="cv-input cv-num w-32 text-right text-2xl font-bold"
                />
              </div>
            </div>
            <input
              type="range"
              min={1}
              max={Math.max(1, balance)}
              step={1}
              value={Math.min(Math.max(stake, 1), balance)}
              onChange={(e) => setStake(Number(e.target.value))}
              className="cv-range mt-3"
              aria-label={s.stake}
            />
            <div className="mt-2 grid grid-cols-4 gap-2">
              {[0.1, 0.25, 0.5, 1].map((f, i) => (
                <button
                  key={f}
                  onClick={() => setStake(Math.max(1, Math.floor(balance * f)))}
                  className="cv-btn-ghost cv-num min-h-10 px-2 py-2 text-xs"
                >
                  {s.quick[i]}
                </button>
              ))}
            </div>

            <dl className="mt-5 space-y-2 rounded-xl border border-[var(--cv-line)] bg-[var(--cv-bg)] p-4">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-sm text-[var(--cv-dim)]">{s.ifWin}</dt>
                <dd className="cv-num text-right">
                  <span className="cv-up text-xl font-bold">{chips(valid ? stake * 2 : 0)}</span>
                  <span className="ml-2 text-xs text-[var(--cv-dim)]">
                    +{chips(valid ? stake : 0)} {s.profit}
                  </span>
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-sm text-[var(--cv-dim)]">{s.ifLose}</dt>
                <dd className="cv-num cv-down text-xl font-bold">{chips(valid ? stake : 0)}</dd>
              </div>
            </dl>

            <p className="mt-3 text-xs text-[var(--cv-dim)]">{s.locks}</p>
            {!valid && stake > balance && <p className="mt-2 text-sm text-[var(--cv-loss)]">{s.errors.too_big}</p>}
            {error && <p className="mt-2 text-sm text-[var(--cv-loss)]">{error}</p>}

            <button onClick={place} disabled={!valid || pending} className="cv-btn mt-4 w-full py-3 text-base">
              {pending ? s.placing : s.place(chips(valid ? stake : 0), pick)}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
