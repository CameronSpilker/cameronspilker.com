"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { covered as copy } from "@/content/covered";
import { chips } from "@/lib/covered/lines";
import { finishTourAction } from "@/app/covered/actions";
import type { Tab } from "./AppNav";

/** Events the tour sends: LeagueTabs switches tab, Board opens or closes the slip. */
export const TOUR_TAB = "cv-tour-tab";
export const TOUR_SLIP = "cv-tour-slip";

type Target = { sel: string[]; label: string };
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
        { sel: ["[data-tour-game] .cv-bet"], label: t.game.tags.bet },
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

/** The first element a target names that is on screen at all. */
function find(t: Target): HTMLElement | null {
  for (const s of t.sel) {
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(s))) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return el;
    }
  }
  return null;
}

type Lit = { n: number; label: string; x: number; y: number; w: number; h: number };

const PAD = 6; // room between a lit part and its ring
const TH = 28; // a tag's height on one line
const GAP = 10; // from a ring to its tag, room for the arrow
const EDGE = 10;

type Box = { l: number; t: number; r: number; b: number };
type Placed = Lit & { left: number; top: number; side: "below" | "above" | "left" | "right"; arrow: number };

const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
const ring = (l: Lit): Box => ({ l: l.x - PAD, t: l.y - PAD, r: l.x + l.w + PAD, b: l.y + l.h + PAD });
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/**
 * Where the card and each tag go. Every spot is scored by what it would
 * cover: off the screen worst, then the card or another tag, then a lit
 * part. Dimmed page costs nothing. The lowest score wins, ties going to the
 * first spot tried (the card at the bottom, a tag under its part).
 */
export function layout(lit: Lit[], widths: number[], W: number, H: number, cardH: number) {
  const rings = lit.map(ring);
  const off = (b: Box) => (b.r - b.l) * (b.b - b.t) - overlap(b, { l: 0, t: 0, r: W, b: H });
  const zone = (r: Box): Box => ({ ...r, t: r.t - GAP - TH, b: r.b + GAP + TH });

  const cardTops = [H - EDGE - cardH, EDGE];
  for (const r of rings) cardTops.push(r.b + GAP + TH + 4, r.t - GAP - TH - 4 - cardH);
  let cardTop = cardTops[0];
  let best = Infinity;
  for (const top of cardTops) {
    const c = { l: 0, t: clamp(top, EDGE, H - EDGE - cardH), r: W, b: 0 };
    c.b = c.t + cardH;
    const score = rings.reduce((n, r) => n + overlap(c, r) * 3 + overlap(c, zone(r)), 0);
    if (score < best - 1) {
      best = score;
      cardTop = c.t;
    }
  }
  const card: Box = { l: 0, t: cardTop, r: W, b: cardTop + cardH };

  const placed: Placed[] = [];
  lit.forEach((l, k) => {
    const tw = Math.min(widths[k] ?? 160, W - EDGE * 2);
    const r = rings[k];
    const cx = l.x + l.w / 2;
    // Under or over a part, the tag lines up with its left edge, or its right on the right half.
    // When that spot is taken, the other edge is tried next.
    const atLeft = clamp(r.l, EDGE, W - EDGE - tw);
    const atRight = clamp(r.r - tw, EDGE, W - EDGE - tw);
    const [lx, alt] = cx > W / 2 ? [atRight, atLeft] : [atLeft, atRight];
    const midY = l.y + l.h / 2 - TH / 2;
    const tries: Omit<Placed, keyof Lit>[] = [
      { side: "below", left: lx, top: r.b + GAP, arrow: 0 },
      { side: "above", left: lx, top: r.t - GAP - TH, arrow: 0 },
      { side: "below", left: alt, top: r.b + GAP, arrow: 0 },
      { side: "above", left: alt, top: r.t - GAP - TH, arrow: 0 },
      { side: "left", left: r.l - GAP - tw, top: midY, arrow: 0 },
      { side: "right", left: r.r + GAP, top: midY, arrow: 0 },
    ];
    let pick = tries[0];
    let low = Infinity;
    for (const t of tries) {
      const b = { l: t.left, t: t.top, r: t.left + tw, b: t.top + TH };
      let score = off(b) * 100 + overlap(b, card) * 20;
      for (const p of placed) score += overlap(b, { l: p.left, t: p.top, r: p.left + (widths[p.n - 1] ?? 160), b: p.top + TH }) * 20;
      rings.forEach((o) => (score += overlap(b, o) * 4));
      if (score < low - 1) {
        low = score;
        pick = t;
      }
    }
    const arrow = pick.side === "below" || pick.side === "above" ? clamp(cx - pick.left, 14, tw - 14) : TH / 2;
    placed.push({ ...l, ...pick, arrow });
  });
  return { cardTop, tags: placed };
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
  const all = steps(startingChips);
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
    let targets = step.targets.map((t) => ({ t, el: find(t) })).filter((x) => x.el);
    if (targets.length === 0 && step.fallback) {
      const el = find(step.fallback);
      targets = el ? [{ t: step.fallback, el }] : [];
    }
    setLit(
      targets.map(({ t, el }, k) => {
        const r = el!.getBoundingClientRect();
        return { n: k + 1, label: t.label, x: r.left, y: r.top, w: r.width, h: r.height };
      }),
    );
  }, [step]);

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
      next.current?.focus();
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

  // Sizes come from what actually rendered, so the layout above runs again with them.
  useLayoutEffect(() => {
    if (card.current && card.current.offsetHeight !== cardH) setCardH(card.current.offsetHeight);
    const w = lit.map((_, k) => tagEls.current[k]?.offsetWidth ?? 160);
    if (w.join() !== widths.join()) setWidths(w);
  }, [cardH, lit, widths, i, open, view.w]);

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

  const { cardTop, tags } = layout(lit, widths, view.w, view.h, cardH);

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
            {lit.map((l) => (
              <rect key={l.n} x={l.x - PAD} y={l.y - PAD} width={l.w + PAD * 2} height={l.h + PAD * 2} rx={12} fill="black" />
            ))}
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="rgba(4, 16, 12, 0.8)" mask="url(#cv-tour-mask)" />
      </svg>

      {tags.map((l, k) => (
        <div key={l.n} aria-hidden="true">
          <div className="cv-tour-ring" style={{ left: l.x - PAD, top: l.y - PAD, width: l.w + PAD * 2, height: l.h + PAD * 2 }} />
          <div
            ref={(el) => {
              tagEls.current[k] = el;
            }}
            className="cv-tour-tag"
            data-side={l.side}
            style={{ left: l.left, top: l.top, maxWidth: view.w - EDGE * 2, ["--arrow" as string]: `${l.arrow}px` }}
          >
            <span className="cv-tour-n">{l.n}</span>
            {l.label}
          </div>
        </div>
      ))}

      <div ref={card} className="cv-panel cv-tour-card" style={{ top: cardTop }}>
        <div className="flex items-center justify-between gap-3">
          <span className="cv-label text-[var(--cv-dim)]">{t.count(i + 1, all.length)}</span>
          {i < all.length - 1 && (
            <button type="button" onClick={finish} className="cv-btn-ghost min-h-9 px-3 py-1 text-[0.8125rem]">
              {t.skip}
            </button>
          )}
        </div>
        <h2 id="cv-tour-title" className="cv-wide mt-2 text-[1.375rem] leading-[1.05] uppercase">
          {step.title}
        </h2>
        <p className="mt-1.5 text-[0.9375rem] leading-snug text-[var(--cv-text)]">
          <Rich text={step.body} />
        </p>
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
