"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { stopwatch as copy } from "@/content/games";
import { createBeeper, type Note } from "@/lib/games/beeper";
import { burstConfetti } from "@/components/tools/confetti";
import { SevenSegment } from "./SevenSegment";
import {
  DEFAULT_TARGET,
  HIDE_AFTER_MS,
  TARGETS,
  format,
  grade,
  isBest,
  miss,
  parseBests,
  toHundredths,
  type Bests,
  type Target,
} from "@/lib/games/stopwatch";

const BESTS_KEY = "stopwatch-bests";
const SOUND_KEY = "stopwatch-sound";
const TARGET_KEY = "stopwatch-target";

const START: Note[] = [{ freq: 880, ms: 60, wave: "square", vol: 0.4 }];
const STOP: Note[] = [{ freq: 440, ms: 90, wave: "square", vol: 0.45 }];
const PERFECT: Note[] = [
  { freq: 784, ms: 100, gap: 20 },
  { freq: 1047, ms: 100, gap: 20 },
  { freq: 1568, ms: 300 },
];

function load(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private windows and full storage: the game still plays, it just forgets.
  }
}

/** The LED shows seconds and hundredths, held at 99.99. */
const led = (h: number) => (Math.min(h, 9999) / 100).toFixed(2);

type Result = { stopped: number; missH: number; best: boolean };

export function Stopwatch() {
  const [target, setTarget] = useState<Target>(DEFAULT_TARGET);
  const [sound, setSound] = useState(true);
  const [bests, setBests] = useState<Bests>({});
  const [running, setRunning] = useState(false);
  const [shown, setShown] = useState(0);
  const [dark, setDark] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const startedAt = useRef(0);
  const frame = useRef(0);
  const soundRef = useRef(sound);
  const beeper = useRef<ReturnType<typeof createBeeper> | null>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    soundRef.current = sound;
  }, [sound]);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- reading storage after hydration */
    try {
      setBests(parseBests(JSON.parse(load(BESTS_KEY) ?? "null")));
    } catch {
      setBests({});
    }
    if (load(SOUND_KEY) === "off") setSound(false);
    const t = Number(load(TARGET_KEY));
    const match = TARGETS.find((x) => x === t);
    if (match !== undefined) setTarget(match);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => () => {
    cancelAnimationFrame(frame.current);
    beeper.current?.close();
  }, []);

  const notes = useCallback((n: Note[]) => {
    if (!soundRef.current) return;
    beeper.current ??= createBeeper();
    beeper.current.notes(n);
  }, []);

  const start = useCallback(() => {
    beeper.current ??= createBeeper();
    beeper.current.unlock();
    setResult(null);
    setDark(false);
    setShown(0);
    setRunning(true);
    startedAt.current = performance.now();
    const tick = () => {
      const ms = performance.now() - startedAt.current;
      if (ms >= HIDE_AFTER_MS) {
        // Once dark, stop drawing: nothing on screen changes until Stop.
        setDark(true);
        return;
      }
      setShown(toHundredths(ms));
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    notes(START);
    setAnnouncement(copy.announce.started(target));
  }, [notes, target]);

  const stop = useCallback(() => {
    const stopped = toHundredths(performance.now() - startedAt.current);
    cancelAnimationFrame(frame.current);
    const missH = miss(stopped, target);
    const best = isBest(bests, target, missH);
    if (best) {
      const next = { ...bests, [target]: missH };
      setBests(next);
      save(BESTS_KEY, JSON.stringify(next));
    }
    setRunning(false);
    setDark(false);
    setShown(stopped);
    setResult({ stopped, missH, best });
    const g = grade(missH);
    notes(g === "perfect" ? PERFECT : STOP);
    if (g === "perfect") burstConfetti();
    setAnnouncement(copy.announce.stopped(format(stopped), copy.off(missH)));
  }, [bests, notes, target]);

  const press = useCallback(() => (running ? stop() : start()), [running, start, stop]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key !== " " && e.key !== "Enter") return;
      const el = document.activeElement;
      // Leave Space and Enter to any other control that has focus.
      if (el instanceof HTMLElement && el !== document.body && el !== button.current) return;
      e.preventDefault();
      press();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [press]);

  const pickTarget = (t: Target) => {
    if (running) return;
    setTarget(t);
    setResult(null);
    setShown(0);
    save(TARGET_KEY, String(t));
  };

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    save(SOUND_KEY, next ? "on" : "off");
    if (!next) beeper.current?.rest();
  };

  const g = result ? grade(result.missH) : null;
  const headline = result ? copy.grades[g!] : running ? (dark ? copy.status.dark : copy.status.running) : copy.status.idle(target);
  const sub = result ? `${copy.off(result.missH)}${result.best ? ` · ${copy.newBest}` : ""}` : " ";

  return (
    <div className="mx-auto flex w-full max-w-[460px] flex-col items-center gap-6">
      <div className="glass w-full rounded-[32px] p-4 sm:p-5">
        <TargetPicker target={target} disabled={running} onPick={pickTarget} />

        <div
          aria-hidden="true"
          className="mt-4 flex h-28 items-center justify-center rounded-[22px] px-4 sm:h-32"
          style={{ background: "var(--pf-glass)", boxShadow: "inset 0 0 0 6px var(--pf-bezel)" }}
        >
          <div className="h-16 sm:h-20">
            <SevenSegment value={dark ? "--.--" : led(shown)} width={4} />
          </div>
        </div>

        <div className="mt-4 min-h-[64px] text-center" aria-hidden="true">
          <p className="text-xl font-bold tracking-tight text-bright sm:text-2xl">{headline}</p>
          <p className="mt-1 font-mono text-xs tracking-wider text-body uppercase">{sub}</p>
        </div>

        <button
          ref={button}
          type="button"
          onPointerDown={(e) => {
            // React the moment a finger lands: a tap's lift would cost a tenth of a second.
            if (e.button !== 0) return;
            e.preventDefault();
            press();
          }}
          onClick={(e) => {
            if (e.detail === 0) press();
          }}
          className={`mt-2 flex aspect-[2/1] w-full items-center justify-center rounded-[28px] text-2xl font-extrabold tracking-wider uppercase select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
            running ? "text-white" : "bg-bright text-ink"
          }`}
          style={{
            background: running ? "var(--pf-led)" : undefined,
            touchAction: "manipulation",
            WebkitTapHighlightColor: "transparent",
          }}
        >
          {running ? copy.buttons.stop : result ? copy.buttons.again : copy.buttons.start}
        </button>

        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={toggleSound}
            aria-label={sound ? copy.buttons.soundIsOn : copy.buttons.soundIsOff}
            className="rounded-full border border-line px-4 py-3 font-mono text-[11px] font-bold tracking-wider text-bright uppercase"
          >
            {copy.buttons.sound} · {sound ? copy.buttons.on : copy.buttons.off}
          </button>
        </div>
      </div>

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      <section className="w-full text-sm">
        <h2 className="font-semibold text-bright">{copy.best.title}</h2>
        <dl className="mt-2 grid grid-cols-3 gap-2">
          {TARGETS.map((t) => {
            const b = bests[t];
            return (
              <div key={t} className="glass rounded-2xl p-3 text-center">
                <dt className="font-mono text-[11px] font-bold tracking-wider text-body uppercase">{copy.target.option(t)}</dt>
                <dd className="mt-1 font-semibold text-bright">{b === undefined ? copy.best.none : copy.off(b)}</dd>
              </div>
            );
          })}
        </dl>
      </section>
    </div>
  );
}

function TargetPicker({ target, disabled, onPick }: { target: Target; disabled: boolean; onPick: (t: Target) => void }) {
  return (
    <div role="radiogroup" aria-label={copy.target.label} className="flex flex-wrap items-center justify-center gap-2">
      <span className="font-mono text-[11px] font-bold tracking-wider text-body uppercase">{copy.target.label}</span>
      <div className="flex rounded-full border border-line p-0.5">
        {TARGETS.map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={t === target}
            disabled={disabled}
            onClick={() => onPick(t)}
            className={`rounded-full px-4 py-1.5 font-mono text-xs font-bold transition-colors disabled:opacity-50 ${
              t === target ? "bg-bright text-ink" : "text-body hover:text-bright"
            }`}
          >
            {copy.target.option(t)}
          </button>
        ))}
      </div>
    </div>
  );
}
