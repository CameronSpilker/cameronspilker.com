"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { covered as copy } from "@/content/covered";
import { chips, coverRule, formatLine, sideLine } from "@/lib/covered/lines";
import { chipStack, marginStrip, slipChips, tappedStack } from "@/lib/covered/visual";
import type { Game, Side, Team } from "@/lib/covered/types";
import { placeBetAction } from "@/app/covered/actions";
import { TeamLogo } from "./TeamLogo";
import { LocalTime } from "./LocalTime";
import { Countdown } from "./Countdown";
import { Chip3D, ChipStack, chipLabel } from "./Chips";
import { teamHex } from "./BetStub";

const SPAN = 21;

/**
 * The bet slip, as a sheet from the bottom on a phone. Everything about the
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
  side: Side;
  balance: number;
  startingChips: number;
  now: number;
  onClose: () => void;
}) {
  const router = useRouter();
  const s = copy.slip;
  const [side, setSide] = useState<Side>(initialSide);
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

  const team = side === "home" ? game.home! : game.away!;
  const line = sideLine(homeLine, side);
  const rule = coverRule(team.short, line);
  const valid = Number.isInteger(stake) && stake >= 1 && stake <= balance;
  const pick = `${team.abbr || team.short} ${formatLine(line)}`;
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
      <button aria-label={s.cancel} className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="cv-panel relative max-h-[94dvh] w-full max-w-md overflow-y-auto rounded-t-[1.5rem] rounded-b-none px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-[1.5rem] sm:px-5 sm:pt-5">
        <div aria-hidden="true" className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-[#d6c9a6] sm:hidden" />
        <div className="flex items-center justify-between gap-2">
          <p className="cv-label truncate">
            {s.title} · {game.round.split(" · ")[0]}
          </p>
          <button onClick={onClose} className="cv-label -mr-2 shrink-0 rounded-full px-3 py-2 hover:text-[var(--cv-text)]">
            {s.cancel}
          </button>
        </div>
        <p className="cv-num -mt-1 text-xs text-[var(--cv-dim)]">
          <LocalTime iso={game.kickoff} /> · <Countdown iso={game.kickoff} now={now} />
        </p>

        {done !== null ? (
          <div className="py-6 text-center">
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
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {(["away", "home"] as const).map((sd) => {
                const t = sd === "home" ? game.home! : game.away!;
                return (
                  <button
                    key={sd}
                    data-picked={side === sd}
                    onClick={() => setSide(sd)}
                    className="cv-side flex items-center gap-2.5 p-2.5 text-left"
                    style={{ ["--team" as string]: teamHex(t) }}
                  >
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white">
                      <TeamLogo team={t} size={30} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="cv-wide block truncate text-[0.95rem] leading-tight uppercase">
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
                    </span>
                    {side === sd && <Check />}
                  </button>
                );
              })}
            </div>

            <MarginStrip game={game} homeLine={homeLine} side={side} line={line} />
            {rule.push && <p className="mt-1 text-[0.6875rem] text-[var(--cv-dim)]">{rule.push}</p>}

            <div className="mt-5 flex items-end justify-between gap-3">
              <div className="min-w-0">
                <label htmlFor="cv-stake" className="cv-label block">
                  {s.stake}
                </label>
                <span className="cv-label block normal-case tracking-normal opacity-80">{s.stakeHint}</span>
                <input
                  id="cv-stake"
                  inputMode="numeric"
                  value={Number.isFinite(stake) && stake > 0 ? chips(stake) : ""}
                  placeholder="0"
                  onChange={(e) => setAmount(Number(e.target.value.replace(/[^\d]/g, "")) || 0)}
                  className={`cv-wide mt-1 w-full bg-transparent text-[3.25rem] leading-none outline-none ${stake > balance ? "text-[var(--cv-loss)]" : ""}`}
                />
              </div>
              <ChipStack columns={stack} startingChips={startingChips} rows={8} scale={1.05} labels className="pb-1 text-[var(--cv-dim)]" />
            </div>

            <div className="mt-3 grid grid-cols-5 gap-1.5">
              {values.map((c) => (
                <button
                  key={c.value}
                  onClick={() => tap(c.value)}
                  disabled={(valid ? stake : 0) + c.value > balance}
                  className="cv-chip-btn grid place-items-center"
                  aria-label={`+${chips(c.value)}`}
                >
                  <Chip3D color={c.denom} size={60} label={chipLabel(c.value)} />
                </button>
              ))}
              <button onClick={() => setAmount(balance)} className="cv-chip-btn grid place-items-center" aria-label={s.all}>
                <Chip3D color="gold" size={60} label={s.all.toUpperCase()} />
              </button>
            </div>

            <div className="mt-3 flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={Math.max(1, balance)}
                step={1}
                value={Math.min(Math.max(stake, 0), balance)}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="cv-range"
                aria-label={s.stake}
              />
              {taps && taps.length > 0 && (
                <button onClick={undo} className="cv-label shrink-0 rounded-full px-2 py-1 hover:text-[var(--cv-text)]">
                  {s.undo}
                </button>
              )}
              <button
                onClick={() => {
                  setTaps([]);
                  setStake(0);
                }}
                className="cv-label shrink-0 rounded-full px-2 py-1 hover:text-[var(--cv-text)]"
              >
                {s.clear}
              </button>
            </div>
            <div className="cv-num flex justify-between text-[0.6875rem] text-[var(--cv-dim)]">
              <span>0</span>
              <span>{chips(balance)}</span>
            </div>

            <Outcomes stake={shown} balance={balance} />

            {!valid && stake > balance && <p className="mt-3 text-sm font-semibold text-[var(--cv-loss)]">{s.errors.too_big}</p>}
            {error && <p className="mt-3 text-sm font-semibold text-[var(--cv-loss)]">{error}</p>}

            <button onClick={place} disabled={!valid || pending} className="cv-btn mt-4 w-full py-4 text-base">
              {pending ? s.placing : s.place(chips(shown), pick)}
            </button>
            <p className="mt-2 text-center text-[0.6875rem] text-[var(--cv-dim)]">{s.locks}</p>
          </>
        )}
      </div>
    </div>
  );
}

function Check() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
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
      ✕ {s.youLose.toUpperCase()}
    </span>
  );
  const win = (
    <span className="cv-num flex items-center justify-center gap-1 truncate text-xs font-bold">
      ✓ {s.youWin.toUpperCase()}
    </span>
  );
  const ticks = [-14, -7, 0, 7, 14];
  const name = (t: Team | null) => t?.abbr || t?.short || "";
  return (
    <div className="mt-5">
      <p className="cv-label">{s.margin}</p>
      <div className="relative mt-7">
        <span
          className="cv-pill absolute -top-6 -translate-x-1/2 bg-[var(--cv-ink)] text-[0.6875rem] text-[var(--cv-cream)]"
          style={{ left: `${Math.min(88, Math.max(12, pct))}%` }}
        >
          {formatLine(line)}
        </span>
        <div className="flex h-9 overflow-hidden rounded-lg">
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
      <div className="relative mt-1 h-9">
        {ticks.map((v) => (
          <span key={v} className="absolute top-0 flex -translate-x-1/2 flex-col items-center" style={{ left: `${((v + SPAN) / (2 * SPAN)) * 100}%` }}>
            <span className="h-1.5 border-l border-[var(--cv-dim)]" />
            <span className="cv-num mt-0.5 text-[0.625rem] whitespace-nowrap text-[var(--cv-dim)]">
              {v === 0 ? s.tie.toUpperCase() : Math.abs(v)}
            </span>
          </span>
        ))}
        <span className="absolute top-5 left-0 flex items-center gap-1">
          <TeamLogo team={game.away} size={16} />
          <span className="cv-num text-[0.625rem] font-bold">{s.by(name(game.away), SPAN)}+</span>
        </span>
        <span className="absolute top-5 right-0 flex items-center gap-1">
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
    <div className="mt-4 grid grid-cols-2 gap-2.5">
      <div className="rounded-xl border-2 border-[var(--cv-loss-solid)] bg-[color-mix(in_srgb,var(--cv-loss-solid)_8%,transparent)] p-3">
        <p className="cv-label text-[var(--cv-loss)]">✕ {s.miss}</p>
        <p className="cv-wide cv-down mt-0.5 text-[1.75rem] leading-tight">{stake > 0 ? `−${chips(stake)}` : "0"}</p>
        <Bar parts={[{ w: left / max, c: "#cdbf9c" }]} />
        <p className="cv-num mt-1 text-[0.6875rem] text-[var(--cv-dim)]">{s.left(chips(left))}</p>
      </div>
      <div className="rounded-xl border-2 border-[var(--cv-win-solid)] bg-[color-mix(in_srgb,var(--cv-win-solid)_8%,transparent)] p-3">
        <p className="cv-label text-[var(--cv-win)]">✓ {s.cover}</p>
        <p className="cv-wide cv-up mt-0.5 text-[1.75rem] leading-tight">{stake > 0 ? `+${chips(stake)}` : "0"}</p>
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
    <div className="mt-2 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--cv-ink)_6%,transparent)]">
      {parts.map((p, i) => p.w > 0 && <span key={i} className="rounded-full" style={{ width: `${p.w * 100}%`, backgroundColor: p.c }} />)}
    </div>
  );
}
