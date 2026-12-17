"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { covered as copy } from "@/content/covered";
import { chips } from "@/lib/covered/lines";
import { finishTourAction } from "@/app/covered/actions";
import type { Tab } from "./AppNav";

/** Events the tour sends: LeagueTabs switches tab, Board opens or closes the slip. */
export const TOUR_TAB = "cv-tour-tab";
export const TOUR_SLIP = "cv-tour-slip";

/** What to light, by selectors tried in order; `alt` stands in when none of them is there. */
type Target = { sel: string[]; label: string; alt?: Target };
type Step = { title: string; body: string; tab: Tab; slip: boolean; scroll: "top" | "first"; targets: Target[]; fallback?: Target };

function steps(startingChips: number): Step[] {
  const t = copy.tour.steps;
  return [
    {
      ...t.league,
      body: t.league.body(chips(startingChips)),
      tab: "games",
      slip: false,
      scroll: "top",
      targets: [
        { sel: ['[data-tour="league"]'], label: t.league.tags.league },
        { sel: ['[data-tour="stack"]'], label: t.league.tags.stack },
      ],
    },
    {
      ...t.game,
      tab: "games",
      slip: false,
      scroll: "first",
      targets: [
        { sel: ["[data-tour-game] .cv-closes"], label: t.game.tags.closes },
        // With no chips left there is no Bet button, so the ticket itself is lit.
        { sel: ["[data-tour-game] .cv-bet"], label: t.game.tags.bet, alt: { sel: ["[data-tour-game] .cv-panel"], label: t.game.tags.needs } },
      ],
    },
    {
      ...t.slip,
      tab: "games",
      slip: true,
      scroll: "top",
      targets: [
        { sel: ['[data-tour="slip-sides"]'], label: t.slip.tags.sides },
        { sel: ['[data-tour="slip-chips"]'], label: t.slip.tags.chips },
        { sel: ['[data-tour="slip-lock"]'], label: t.slip.tags.lock },
      ],
    },
    {
      ...t.progress,
      tab: "games",
      slip: false,
      scroll: "first",
      targets: [
        { sel: ['[data-tour="hero"]'], label: t.progress.tags.hero },
        { sel: ['[data-tour="nav-bets"]'], label: t.progress.tags.bets },
      ],
    },
    {
      ...t.badges,
      tab: "standings",
      slip: false,
      scroll: "first",
      targets: [
        { sel: ['#cv-pane-standings ol [data-tour="crown"]', '#cv-pane-standings [data-tour="crown"]'], label: t.badges.tags.crown },
        { sel: ['#cv-pane-standings ol [data-tour="streak"]'], label: t.badges.tags.streak },
      ],
      fallback: { sel: ['[data-tour="badge-key"]'], label: t.badges.tags.key },
    },
  ];
}

/** The first element a target names that is on screen at all, else its stand in's. */
function locate(t: Target): { t: Target; el: HTMLElement } | null {
  for (const s of t.sel) {
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(s))) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return { t, el };
    }
  }
  return t.alt ? locate(t.alt) : null;
}
const find = (t: Target) => locate(t)?.el ?? null;

type Lit = { n: number; label: string; x: number; y: number; w: number; h: number };

const PAD = 6; // room between a lit part and its ring
const TH = 28; // a tag's height on one line
const GAP = 10; // from a ring to its tag, room for the arrow
const EDGE = 10;

type Box = { l: number; t: number; r: number; b: number };
type Side = "below" | "above" | "left" | "right" | "pin";
type Placed = Lit & { left: number; top: number; side: Side; arrow: number };

const CARD_W = 416; // 26rem, the card at its widest
const PIN = 24; // a number on a ring's corner, when its tag has nowhere clear to go
const CLEAR = 4; // the least room kept between a tag and anything else

const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
const grow = (a: Box, n: number): Box => ({ l: a.l - n, t: a.t - n, r: a.r + n, b: a.b + n });
const ring = (l: Lit): Box => ({ l: l.x - PAD, t: l.y - PAD, r: l.x + l.w + PAD, b: l.y + l.h + PAD });
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/**
 * Where the card and each tag go. The card takes the spot that covers the
 * least of the lit parts and the room their tags need, the bottom first.
 * A tag only goes where it is fully clear: on screen, off the card, off
 * every ring and off the other tags. When no spot is clear (a short phone
 * with the slip open, say), its number sits on the ring's corner instead and
 * its words move into the card, so nothing is ever drawn over anything else.
 */
export function layout(lit: Lit[], widths: number[], W: number, H: number, cardH: number, fixed?: { l: number; t: number }) {
  const rings = lit.map(ring);
  const screen: Box = { l: EDGE, t: EDGE, r: W - EDGE, b: H - EDGE };
  const inside = (b: Box) => b.l >= screen.l && b.t >= screen.t && b.r <= screen.r && b.b <= screen.b;
  const zone = (r: Box): Box => ({ ...r, t: r.t - GAP - TH, b: r.b + GAP + TH });

  // The card is centred across the screen; on a wide one it may sit beside the lit parts instead.
  const cardW = Math.min(CARD_W, W - EDGE * 2);
  const mid = (W - cardW) / 2;
  const spots: { l: number; t: number }[] = [H - EDGE - cardH, EDGE].map((t) => ({ l: mid, t }));
  for (const r of rings) spots.push({ l: mid, t: r.b + GAP + TH + CLEAR }, { l: mid, t: r.t - GAP - TH - CLEAR - cardH });
  if (rings.length && W >= 900) {
    const all = rings.reduce((a, r) => ({ l: Math.min(a.l, r.l), t: Math.min(a.t, r.t), r: Math.max(a.r, r.r), b: Math.max(a.b, r.b) }));
    const t = (all.t + all.b - cardH) / 2;
    spots.push({ l: all.r + 40, t }, { l: all.l - 40 - cardW, t });
  }
  let card: Box = { l: mid, t: H - EDGE - cardH, r: mid + cardW, b: H - EDGE };
  let best = Infinity;
  // Once a step is showing, its card stays put, so it never jumps while the page moves.
  for (const spot of fixed ? [fixed] : spots) {
    const l = clamp(spot.l, EDGE, W - EDGE - cardW);
    const t = clamp(spot.t, EDGE, H - EDGE - cardH);
    const c = { l, t, r: l + cardW, b: t + cardH };
    const score = rings.reduce((n, r) => n + overlap(c, r) * 3 + overlap(c, zone(r)), 0);
    if (score < best - 1) {
      best = score;
      card = c;
    }
  }
  // Whether the card had to cover a lit part, so the page can make it shorter.
  const covers = rings.some((r) => overlap(card, r) > 0);

  const taken: Box[] = [card, ...rings];
  const placed: Placed[] = [];
  lit.forEach((l, k) => {
    const tw = Math.min(widths[k] ?? 160, W - EDGE * 2);
    const r = rings[k];
    const cx = l.x + l.w / 2;
    // Lined up with the part's left edge, its right edge, its middle, then either side of the screen.
    const xs = [r.l, r.r - tw, cx - tw / 2, EDGE, W - EDGE - tw].map((x) => clamp(x, EDGE, W - EDGE - tw));
    if (cx > W / 2) [xs[0], xs[1]] = [xs[1], xs[0]];
    const midY = l.y + l.h / 2 - TH / 2;
    const tries: Omit<Placed, keyof Lit | "arrow">[] = [
      ...xs.map((left) => ({ side: "below" as const, left, top: r.b + GAP })),
      ...xs.map((left) => ({ side: "above" as const, left, top: r.t - GAP - TH })),
      { side: "left", left: r.l - GAP - tw, top: midY },
      { side: "right", left: r.r + GAP, top: midY },
    ];
    const pick = tries.find((t) => {
      const b = { l: t.left, t: t.top, r: t.left + tw, b: t.top + TH };
      // The arrow has to reach the part from wherever the tag sits.
      if ((t.side === "below" || t.side === "above") && (cx < t.left + 12 || cx > t.left + tw - 12) && (r.r < t.left + 12 || r.l > t.left + tw - 12)) return false;
      return inside(b) && taken.every((o) => overlap(grow(b, CLEAR), o) === 0);
    });
    if (pick) {
      const arrow = pick.side === "below" || pick.side === "above" ? clamp(cx - pick.left, 14, tw - 14) : TH / 2;
      placed.push({ ...l, ...pick, arrow });
      taken.push({ l: pick.left, t: pick.top, r: pick.left + tw, b: pick.top + TH });
    } else {
      const left = clamp(r.l - PIN / 3, 0, W - PIN);
      const top = clamp(r.t - PIN / 3, 0, H - PIN);
      placed.push({ ...l, side: "pin", left, top, arrow: 0 });
    }
  });
  return { card, covers, tags: placed };
}

/** **bold** in a line of copy. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split("**").map((part, i) =>
        i % 2 ? (
          <b key={i} className="font-extrabold text-[var(--cv-ink)]">
            {part}
          </b>
        ) : (
          part
        ),
      )}
    </>
  );
}

/**
 * The tour on first sign in. It sits over the real league page: the page
 * dims, the parts that matter stay lit inside a gold ring, numbered tags
 * point at them, and a card says what to do. It moves the page itself (the
 * tab, the scroll, the slip) so each step lights what is really there, and
 * it catches every tap, so nothing on the page is pressed by accident.
 */
export function Tour({ startingChips, replay }: { startingChips: number; replay: boolean }) {
  // Built once, so the step effect below runs once per step rather than every render.
  const all = useMemo(() => steps(startingChips), [startingChips]);
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const [lit, setLit] = useState<Lit[]>([]);
  const [view, setView] = useState({ w: 390, h: 844 });
  const [cardH, setCardH] = useState(240);
  const [widths, setWidths] = useState<number[]>([]);
  const tagEls = useRef<(HTMLDivElement | null)[]>([]);
  const card = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const touch = useRef<number | null>(null);
  const litStep = useRef(-1);
  const step = all[i];

  // Opened on the client only, so the server never renders it.
  useEffect(() => {
    const id = window.setTimeout(() => setOpen(true), 0);
    if (replay) {
      const url = new URL(window.location.href);
      url.searchParams.delete("tour");
      window.history.replaceState(null, "", url);
    }
    return () => window.clearTimeout(id);
  }, [replay]);

  const measure = useCallback(() => {
    setView({ w: window.innerWidth, h: window.innerHeight });
    let targets = step.targets.map(locate).filter((x) => x !== null);
    if (targets.length === 0 && step.fallback) {
      const x = locate(step.fallback);
      targets = x ? [x] : [];
    }
    litStep.current = i;
    setLit(
      targets.map(({ t, el }, k) => {
        const r = el.getBoundingClientRect();
        return { n: k + 1, label: t.label, x: r.left, y: r.top, w: r.width, h: r.height };
      }),
    );
  }, [step, i]);

  // Each step sets the page up (tab, slip, scroll), then lights what is there.
  useEffect(() => {
    if (!open) return;
    window.dispatchEvent(new CustomEvent<Tab>(TOUR_TAB, { detail: step.tab }));
    window.dispatchEvent(new CustomEvent(TOUR_SLIP, { detail: { open: step.slip } }));
    const id = window.setTimeout(() => {
      if (step.scroll === "top") window.scrollTo({ top: 0 });
      else {
        const first = step.targets.map(find).find(Boolean) ?? (step.fallback ? find(step.fallback) : null);
        if (first) {
          const r = first.getBoundingClientRect();
          // Near the top, under the bar, so the card has the room below.
          window.scrollTo({ top: Math.max(0, window.scrollY + r.top - 96) });
        }
      }
      measure();
    }, 80);
    return () => window.clearTimeout(id);
  }, [open, step, measure]);

  useEffect(() => {
    if (!open) return;
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, { passive: true });
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure);
    };
  }, [open, measure]);

  // Sizes come from what actually rendered, so the layout runs again with them.
  // When even the best spot would cover a lit part, the card drops its
  // paragraph for that step (the tags still say what to do), which can then
  // shrink it once.
  // A step shows only once it has settled: scrolled, measured and sized. Until
  // then the page stays dim with nothing on it, so the card and tags appear
  // once, in place, rather than hopping about while the page moves under them.
  const [shown, setShown] = useState<{ i: number; l: number; t: number } | null>(null);
  const ready = shown?.i === i;
  const { card: at, covers, tags } = layout(lit, widths, view.w, view.h, cardH, ready ? shown : undefined);
  const pins = tags.filter((l) => l.side === "pin");
  const title = (
    <h2 id="cv-tour-title" className="cv-wide mt-2 text-[1.375rem] leading-[1.05] uppercase">
      {step.title}
    </h2>
  );
  const [shortStep, setShortStep] = useState(-1);
  const short = shortStep === i;
  const settle = useRef({ key: "", n: 0 });
  useLayoutEffect(() => {
    // A few passes settle it; the cap stops words moving into the card and
    // back out from setting the layout swinging.
    const key = `${i}:${short}:${view.w}:${view.h}`;
    if (settle.current.key !== key) settle.current = { key, n: 0 };
    if (settle.current.n > 6) return;
    const h = card.current?.offsetHeight ?? 0;
    const w = lit.map((_, k) => tagEls.current[k]?.offsetWidth ?? 160);
    let changed = false;
    if (h && h !== cardH) {
      setCardH(h);
      changed = true;
    }
    if (w.join() !== widths.join()) {
      setWidths(w);
      changed = true;
    }
    if (changed) settle.current.n += 1;
  }, [cardH, lit, widths, i, open, view.w, view.h, short]);

  // Settled means nothing has changed for a moment (any change clears the
  // timer). A card that still covers a lit part goes short first, so a
  // passing frame never trims it, and then the step shows.
  useEffect(() => {
    if (!open || ready) return;
    const id = window.setTimeout(() => {
      if (litStep.current !== i) return;
      if (covers && !short) setShortStep(i);
      else setShown({ i, l: at.l, t: at.t });
    }, 120);
    return () => window.clearTimeout(id);
  }, [open, ready, covers, short, i, lit, cardH, widths, at.l, at.t]);

  useEffect(() => {
    if (ready) next.current?.focus();
  }, [ready]);

  const finish = useCallback(() => {
    setOpen(false);
    window.dispatchEvent(new CustomEvent(TOUR_SLIP, { detail: { open: false } }));
    window.dispatchEvent(new CustomEvent<Tab>(TOUR_TAB, { detail: "games" }));
    window.scrollTo({ top: 0 });
    void finishTourAction();
  }, []);

  const go = useCallback(
    (d: number) => {
      const n = i + d;
      if (n < 0) return;
      if (n >= all.length) return finish();
      setI(n);
    },
    [i, all.length, finish],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "Escape") {
        e.stopImmediatePropagation();
        finish();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, go, finish]);

  if (!open) return null;


  const t = copy.tour;
  return (
    <div
      className="fixed inset-0 z-[80]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cv-tour-title"
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touch.current === null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        touch.current = null;
        if (Math.abs(dx) > 48) go(dx < 0 ? 1 : -1);
      }}
    >
      <svg className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <mask id="cv-tour-mask">
            <rect width="100%" height="100%" fill="white" />
            {ready &&
              lit.map((l) => <rect key={l.n} x={l.x - PAD} y={l.y - PAD} width={l.w + PAD * 2} height={l.h + PAD * 2} rx={12} fill="black" />)}
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="rgba(4, 16, 12, 0.8)" mask="url(#cv-tour-mask)" />
      </svg>

      {/* Every tag drawn once out of sight, to measure it wherever it ends up. */}
      <div className="invisible absolute top-0 left-0" aria-hidden="true">
        {lit.map((l, k) => (
          <div
            key={l.n}
            ref={(el) => {
              tagEls.current[k] = el;
            }}
            className="cv-tour-tag"
          >
            <span className="cv-tour-n">{l.n}</span>
            {l.label}
          </div>
        ))}
      </div>

      {ready &&
        tags.map((l) => (
          <div key={l.n} aria-hidden="true">
            <div className="cv-tour-ring" style={{ left: l.x - PAD, top: l.y - PAD, width: l.w + PAD * 2, height: l.h + PAD * 2 }} />
            {l.side === "pin" ? (
              <span className="cv-tour-n cv-tour-pin" style={{ left: l.left, top: l.top }}>
                {l.n}
              </span>
            ) : (
              <div
                className="cv-tour-tag"
                data-side={l.side}
                style={{ left: l.left, top: l.top, maxWidth: view.w - EDGE * 2, ["--arrow" as string]: `${l.arrow}px` }}
              >
                <span className="cv-tour-n">{l.n}</span>
                {l.label}
              </div>
            )}
          </div>
        ))}

      <div ref={card} className="cv-panel cv-tour-card" style={{ left: at.l, top: at.t, width: at.r - at.l, visibility: ready ? "visible" : "hidden" }}>
        {/* Short, the count folds away (the dots still show it) and Skip joins the title. */}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className={short ? "sr-only" : "cv-label text-[var(--cv-dim)]"}>{t.count(i + 1, all.length)}</span>
            {short && title}
          </div>
          {i < all.length - 1 && (
            <button type="button" onClick={finish} className="cv-btn-ghost min-h-9 shrink-0 px-3 py-1 text-[0.8125rem]">
              {t.skip}
            </button>
          )}
        </div>
        {!short && title}
        {!short && (
          <p className="mt-1.5 text-[0.9375rem] leading-snug text-[var(--cv-text)]">
            <Rich text={step.body} />
          </p>
        )}
        {pins.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1">
            {pins.map((l) => (
              <li key={l.n} className="cv-tour-tag cv-tour-key">
                <span className="cv-tour-n">{l.n}</span>
                {l.label}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="flex gap-1.5" aria-hidden="true">
            {all.map((_, k) => (
              <span key={k} className={`block h-2 rounded-[2px] ${k === i ? "w-5 bg-[var(--cv-ink)]" : "w-2 bg-[#d8cba8]"}`} />
            ))}
          </div>
          <div className="flex gap-2">
            {i > 0 && (
              <button type="button" onClick={() => go(-1)} className="cv-icon-btn h-11 w-11" aria-label={t.back}>
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M10 3L5 8l5 5" />
                </svg>
              </button>
            )}
            <button ref={next} type="button" onClick={() => go(1)} className="cv-bet min-h-11 w-auto px-6 text-[0.9375rem]">
              {i === all.length - 1 ? t.done : t.next}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
