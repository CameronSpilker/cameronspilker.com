"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { covered as copy } from "@/content/covered";
import { chips, coverRule, formatLine, sideLine } from "@/lib/covered/lines";
import { chipStack, marginStrip, slipChips, tappedStack } from "@/lib/covered/visual";
import type { Game, Side, Team } from "@/lib/covered/types";
import { placeBetAction } from "@/app/covered/actions";
import { TeamLogo } from "./TeamLogo";
import { Need } from "./Need";
import { LocalTime } from "./LocalTime";
import { Countdown, until } from "./Countdown";
import { lockStage } from "@/lib/covered/kickoff";
import { Chip3D, ChipStack, chipLabel } from "./Chips";
import { teamHex } from "./BetStub";
import { ArrowUp, Check, Clock, Cross, Lock, Undo } from "./Icons";

const SPAN = 21;

/**
 * The bet slip, as a sheet from the bottom on a phone. It opens with no team
 * picked unless a link named one: you choose a side here. Everything about the
 * bet is drawn before it is placed: which final margins win, how big the bet
 * is as a stack of chips, and what your stack becomes either way.
 */
export function BetSlip({
  league,
  game,
  side: initialSide,
  balance,
  startingChips,
  now,
  onClose,
}: {
  league: string;
  game: Game;
  side: Side | null;
  balance: number;
  startingChips: number;
  now: number;
  onClose: () => void;
}) {
  const router = useRouter();
  const s = copy.slip;
  const [side, setSide] = useState<Side | null>(initialSide);
  const [homeLine, setHomeLine] = useState(game.homeLine ?? 0);
  const [stake, setStake] = useState(() => Math.min(balance, Math.max(1, Math.round(startingChips / 10))));
  // The chips tapped onto the slip, in order, so the stack shows exactly
  // those. Typing a number, dragging the slider or going all in clears it,
  // and the stack falls back to the fewest chips that make the amount.
  const [taps, setTaps] = useState<number[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<number | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const team = side === null ? null : side === "home" ? game.home! : game.away!;
  const line = side === null ? null : sideLine(homeLine, side);
  const rule = team && line !== null ? coverRule(team.short, line) : null;
  const valid = Number.isInteger(stake) && stake >= 1 && stake <= balance;
  const pick = team && line !== null ? `${team.abbr || team.short} ${formatLine(line)}` : "";
  const shown = valid ? stake : 0;
  const values = slipChips(startingChips);
  const stack = taps ? tappedStack(taps, startingChips) : chipStack(shown, startingChips);

  function setAmount(n: number) {
    setTaps(null);
    setStake(n);
  }

  function tap(v: number) {
    const now = valid ? stake : 0;
    if (now + v > balance) return;
    const before = taps ?? chipStack(now, startingChips).flatMap((c) => Array<number>(c.count).fill(c.value));
    setTaps([...before, v]);
    setStake(now + v);
  }

  function undo() {
    if (!taps || taps.length === 0) return;
    setTaps(taps.slice(0, -1));
    setStake(stake - taps[taps.length - 1]);
  }

  function place() {
    if (side === null || line === null) return;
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

  const busted = !valid && stake > balance;
  const stage = lockStage(Date.parse(game.kickoff), now);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={s.title}>
      <button aria-label={s.cancel} className="absolute inset-0 bg-black/60" onClick={onClose} />
      {/* A column: the slip scrolls if it must, the button to place the bet never does. */}
      <div className="cv-panel relative flex max-h-[94dvh] w-full max-w-md flex-col rounded-t-[1.5rem] rounded-b-none sm:rounded-[1.5rem]">
        <div className="flex items-center gap-3 px-4 pt-3 pb-2 sm:px-5 sm:pt-4">
          <div className="min-w-0 flex-1">
            {/* A long slate's round is only the day, which the line below already says. */}
            {!/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), /.test(game.round) && <p className="cv-label">{game.round.split(" · ")[0]}</p>}
            <p className="cv-num text-xs text-[var(--cv-dim)]">
              <LocalTime iso={game.kickoff} /> · <Countdown iso={game.kickoff} now={now} />
            </p>
          </div>
          <button onClick={onClose} className="cv-icon-btn" aria-label={s.cancel}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        {/* Says that betting closes at kickoff, louder as it nears. */}
        {done === null && (
          <p className="cv-slip-lock mx-4 mb-2 sm:mx-5" data-stage={stage}>
            {stage === "last" ? <Clock size={14} className="cv-tick" /> : <Lock size={13} />}
            <span>
              {stage === "calm"
                ? s.lock.calm
                : stage === "soon"
                  ? s.lock.soon
                  : stage === "last"
                    ? s.lock.last(until(Date.parse(game.kickoff) - now))
                    : s.errors.closed}
            </span>
          </p>
        )}

        {done !== null ? (
          <div className="px-4 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-center sm:px-5">
            <div className="flex justify-center">
              <ChipStack columns={stack} startingChips={startingChips} scale={1.2} labels />
            </div>
            <p className="cv-wordmark mt-4 text-3xl">{s.placed}</p>
            <p className="cv-num mt-2 font-bold">{s.placedLine(chips(stake), pick)}</p>
            <p className="cv-num mt-1 text-sm text-[var(--cv-dim)]">{s.balanceAfter(chips(done))}</p>
            <button onClick={onClose} className="cv-btn mt-6 w-full py-3.5">
              {s.done}
            </button>
          </div>
        ) : (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3 sm:px-5">
              <div data-tour="slip-sides" className="grid grid-cols-2 gap-2">
                {(["away", "home"] as const).map((sd) => {
                  const t = sd === "home" ? game.home! : game.away!;
                  return (
                    <button
                      key={sd}
                      data-picked={side === sd}
                      onClick={() => setSide(sd)}
                      className="cv-side flex items-center gap-2 p-2 text-left"
                      style={{ ["--team" as string]: teamHex(t) }}
                    >
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white">
                        <TeamLogo team={t} size={28} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="cv-wide block truncate text-[0.9rem] leading-tight uppercase">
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
                        <span className="cv-wide block text-lg leading-tight opacity-80">{formatLine(sideLine(homeLine, sd))}</span>
                        <Need line={sideLine(homeLine, sd)} className="mt-0.5 block text-[0.6875rem] leading-tight font-semibold opacity-80" />
                      </span>
                      {side === sd && <Check size={20} />}
                    </button>
                  );
                })}
              </div>

              {side !== null && line !== null && rule ? (
                <>
                  {/* The bet in one sentence, so the line never needs working out. */}
                  <div className="mt-3 min-h-[4.5rem] rounded-xl bg-[var(--cv-ink)] px-3.5 py-2.5 text-[var(--cv-cream)]">
                    <p className="cv-label text-[0.625rem] text-[var(--cv-gold)]">{s.yourBet}</p>
                    <p className="mt-0.5 text-[0.9375rem] leading-snug font-extrabold">{s.winIf(rule.win)}</p>
                    <p className="mt-0.5 text-xs leading-snug text-[#cfc6ad]">{rule.push ?? s.loseElse}</p>
                  </div>
                  <MarginStrip game={game} homeLine={homeLine} side={side} line={line} />
                </>
              ) : (
                // As tall as the sentence and the strip together, so picking a team does not make the slip jump.
                <p className="cv-num mt-3 grid h-[9.5rem] place-items-center rounded-lg border-2 border-dashed border-[var(--cv-line)] px-3 text-center text-sm font-bold text-[var(--cv-dim)]">
                  <span>
                    <ArrowUp size={14} /> {s.pickSide}
                  </span>
                </p>
              )}

              <div className="mt-3 flex items-center gap-2">
                <label htmlFor="cv-stake" className="sr-only">
                  {s.stake}
                </label>
                <input
                  id="cv-stake"
                  inputMode="numeric"
                  value={Number.isFinite(stake) && stake > 0 ? chips(stake) : ""}
                  placeholder="0"
                  onChange={(e) => setAmount(Number(e.target.value.replace(/[^\d]/g, "")) || 0)}
                  className={`cv-wide w-0 min-w-0 flex-1 bg-transparent text-[2.75rem] leading-none outline-none ${busted ? "text-[var(--cv-loss)]" : ""}`}
                />
                <ChipStack columns={stack} startingChips={startingChips} rows={8} scale={0.75} labels className="text-[var(--cv-dim)]" />
                <span className="flex shrink-0 flex-col gap-1.5">
                  {taps && taps.length > 0 && (
                    <button onClick={undo} className="cv-btn-ghost min-h-9 px-3 py-1 text-[0.8125rem]">
                      <Undo size={13} /> {s.undo}
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setTaps([]);
                      setStake(0);
                    }}
                    disabled={stake === 0}
                    className="cv-btn-ghost min-h-9 px-3 py-1 text-[0.8125rem] disabled:opacity-40"
                  >
                    {s.clear}
                  </button>
                </span>
              </div>

              <div data-tour="slip-chips" className="mt-2 grid grid-cols-5 gap-1.5">
                {values.map((c) => (
                  <button
                    key={c.value}
                    onClick={() => tap(c.value)}
                    disabled={(valid ? stake : 0) + c.value > balance}
                    className="cv-chip-btn grid place-items-center"
                    aria-label={`+${chips(c.value)}`}
                  >
                    <Chip3D color={c.denom} size={54} label={chipLabel(c.value)} />
                  </button>
                ))}
                <button onClick={() => setAmount(balance)} className="cv-chip-btn grid place-items-center" aria-label={s.all}>
                  <Chip3D color="gold" size={54} label={s.all.toUpperCase()} />
                </button>
              </div>

              <Outcomes stake={shown} balance={balance} />
            </div>

            <div className="shrink-0 border-t border-[var(--cv-line)] px-4 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:px-5">
              {busted && <p className="mb-2 text-sm font-semibold text-[var(--cv-loss)]">{s.errors.too_big}</p>}
              {error && <p className="mb-2 text-sm font-semibold text-[var(--cv-loss)]">{error}</p>}
              <button data-tour="slip-lock" onClick={place} disabled={!valid || pending || side === null} className="cv-btn w-full py-4 text-base">
                {pending ? s.placing : side === null ? s.pickFirst : s.place(chips(shown), pick)}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Every final margin from the away team by 21 to the home team by 21, split
 * at the line into the part where this bet wins and the part where it loses.
 */
function MarginStrip({ game, homeLine, side, line }: { game: Game; homeLine: number; side: Side; line: number }) {
  const s = copy.slip;
  const { cut, winRight } = marginStrip(homeLine, side, SPAN);
  const pct = cut * 100;
  const lose = (
    <span className="cv-num flex items-center justify-center gap-1 truncate text-xs font-bold">
      <Cross size={11} /> {s.youLose.toUpperCase()}
    </span>
  );
  const win = (
    <span className="cv-num flex items-center justify-center gap-1 truncate text-xs font-bold">
      <Check size={11} /> {s.youWin.toUpperCase()}
    </span>
  );
  const ticks = [-7, 0, 7];
  const name = (t: Team | null) => t?.abbr || t?.short || "";
  return (
    <div className="mt-3">
      <div className="relative mt-6">
        <span
          className="cv-pill absolute -top-6 -translate-x-1/2 bg-[var(--cv-ink)] text-[0.6875rem] text-[var(--cv-cream)]"
          style={{ left: `${Math.min(88, Math.max(12, pct))}%` }}
        >
          {formatLine(line)}
        </span>
        <div className="flex h-8 overflow-hidden rounded-lg">
          <div
            className={`grid place-items-center ${winRight ? "bg-[#d8d2c2] text-[#5d5647]" : "bg-[var(--cv-win-solid)] text-white"}`}
            style={{ width: `${pct}%` }}
          >
            {pct > 22 && (winRight ? lose : win)}
          </div>
          <div
            className={`grid flex-1 place-items-center ${winRight ? "bg-[var(--cv-win-solid)] text-white" : "bg-[#d8d2c2] text-[#5d5647]"}`}
          >
            {pct < 78 && (winRight ? win : lose)}
          </div>
        </div>
        <span className="absolute -top-1 -bottom-1 border-l-2 border-dashed border-[var(--cv-ink)]" style={{ left: `${pct}%` }} />
      </div>
      {/* One row under the strip: each team's end, and the marks between. */}
      <div className="relative mt-1 h-5">
        <span className="absolute top-0 left-0 flex items-center gap-1">
          <TeamLogo team={game.away} size={16} />
          <span className="cv-num text-[0.625rem] font-bold">{s.by(name(game.away), SPAN)}+</span>
        </span>
        {ticks.map((v) => (
          <span
            key={v}
            className="cv-num absolute top-0.5 -translate-x-1/2 text-[0.625rem] whitespace-nowrap text-[var(--cv-dim)]"
            style={{ left: `${((v + SPAN) / (2 * SPAN)) * 100}%` }}
          >
            {v === 0 ? s.tie.toUpperCase() : Math.abs(v)}
          </span>
        ))}
        <span className="absolute top-0 right-0 flex items-center gap-1">
          <span className="cv-num text-[0.625rem] font-bold">{s.by(name(game.home), SPAN)}+</span>
          <TeamLogo team={game.home} size={16} />
        </span>
      </div>
    </div>
  );
}

/** Your stack after a miss and after a cover, as numbers and as bars on one scale. */
function Outcomes({ stake, balance }: { stake: number; balance: number }) {
  const s = copy.slip;
  const max = Math.max(1, balance + stake);
  const left = balance - stake;
  return (
    <div className="mt-3 grid grid-cols-2 gap-2">
      <div className="rounded-xl border-2 border-[var(--cv-loss-solid)] bg-[color-mix(in_srgb,var(--cv-loss-solid)_8%,transparent)] px-3 py-2">
        <p className="flex items-baseline justify-between gap-2">
          <span className="cv-label text-[var(--cv-loss)]">
            <Cross size={11} /> {s.miss}
          </span>
          <span className="cv-wide cv-down text-xl leading-tight">{stake > 0 ? `−${chips(stake)}` : "0"}</span>
        </p>
        <Bar parts={[{ w: left / max, c: "#cdbf9c" }]} />
        <p className="cv-num mt-1 text-[0.6875rem] text-[var(--cv-dim)]">{s.left(chips(left))}</p>
      </div>
      <div className="rounded-xl border-2 border-[var(--cv-win-solid)] bg-[color-mix(in_srgb,var(--cv-win-solid)_8%,transparent)] px-3 py-2">
        <p className="flex items-baseline justify-between gap-2">
          <span className="cv-label text-[var(--cv-win)]">
            <Check size={11} /> {s.coverShort}
          </span>
          <span className="cv-wide cv-up text-xl leading-tight">{stake > 0 ? `+${chips(stake)}` : "0"}</span>
        </p>
        <Bar
          parts={[
            { w: left / max, c: "#cdbf9c" },
            { w: (2 * stake) / max, c: "var(--cv-win-solid)" },
          ]}
        />
        <p className="cv-num mt-1 text-[0.6875rem] text-[var(--cv-dim)]">{s.newStack(chips(balance + stake))}</p>
      </div>
    </div>
  );
}

function Bar({ parts }: { parts: { w: number; c: string }[] }) {
  return (
    <div className="mt-1.5 flex h-2 gap-0.5 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--cv-ink)_6%,transparent)]">
      {parts.map((p, i) => p.w > 0 && <span key={i} className="rounded-full" style={{ width: `${p.w * 100}%`, backgroundColor: p.c }} />)}
    </div>
  );
}
