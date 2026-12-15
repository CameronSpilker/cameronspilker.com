"use client";

import { useEffect, useRef, useState } from "react";
import { signedChips } from "@/lib/covered/lines";

export type ProfitSeries = {
  userId: string;
  name: string;
  me: boolean;
  /** Cumulative profit after each settled game, in kickoff order. */
  points: { t: number; profit: number }[];
};

/**
 * Up or down over the season, one line per player. You are drawn in gold
 * and everyone else in a quiet grey, so the chart answers "how am I
 * doing against them" without asking anyone to match colours to names. Names
 * sit at the end of each line instead of in a legend.
 */
const PAD = { top: 14, right: 112, bottom: 26, left: 52 };

export function ProfitChart({ series, start, end }: { series: ProfitSeries[]; start: number; end: number }) {
  const box = useRef<HTMLDivElement | null>(null);
  // Starts at the sidebar width it usually gets, then measures.
  const [W, setW] = useState(320);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(300, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const H = 220;
  const all = series.flatMap((s) => s.points.map((p) => p.profit));
  const extent = Math.max(100, ...all.map(Math.abs));
  const top = niceCeil(extent);
  const iw = W - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const span = Math.max(1, end - start);
  const x = (t: number) => PAD.left + ((t - start) / span) * iw;
  const y = (v: number) => PAD.top + ih / 2 - (v / top) * (ih / 2);

  const path = (pts: ProfitSeries["points"]) => {
    let d = `M${x(start).toFixed(1)},${y(0).toFixed(1)}`;
    let last = 0;
    for (const p of pts) {
      d += `H${x(p.t).toFixed(1)}V${y(p.profit).toFixed(1)}`;
      last = p.profit;
    }
    return `${d}H${x(end).toFixed(1)}V${y(last).toFixed(1)}`;
  };

  // End labels, nudged apart so two players level on chips do not overprint.
  const ends = series
    .map((s) => ({ s, v: s.points.at(-1)?.profit ?? 0 }))
    .map((e) => ({ ...e, ly: y(e.v) }))
    .sort((a, b) => a.ly - b.ly);
  for (let i = 1; i < ends.length; i++) if (ends[i].ly - ends[i - 1].ly < 13) ends[i].ly = ends[i - 1].ly + 13;

  const ordered = [...series].sort((a, b) => Number(a.me) - Number(b.me));
  const ticks = [-top, -top / 2, 0, top / 2, top];
  const days = dayTicks(start, end, W < 480 ? 4 : 7);

  return (
    <div ref={box}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block w-full"
        role="img"
        aria-label={ends.map((e) => `${e.s.name} ${signedChips(e.v)}`).join(", ")}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} stroke={v === 0 ? "var(--cv-dim)" : "var(--cv-grid)"}
              strokeOpacity={v === 0 ? 0.5 : 1} />
            <text
              x={PAD.left - 8}
              y={y(v)}
              textAnchor="end"
              dominantBaseline="central"
              fontSize="11"
              fill="var(--cv-dim)"
              className="cv-num"
            >
              {v === 0 ? "0" : signedChips(v)}
            </text>
          </g>
        ))}
        {days.map((d) => (
          <text key={d.t} x={x(d.t)} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--cv-dim)" className="cv-num">
            {d.label}
          </text>
        ))}
        {ordered.map((s) => (
          <path
            key={s.userId}
            d={path(s.points)}
            fill="none"
            stroke={s.me ? "var(--cv-me)" : "var(--cv-push)"}
            strokeOpacity={s.me ? 1 : 0.55}
            strokeWidth={s.me ? 3 : 1.5}
            strokeLinejoin="round"
          />
        ))}
        {ends.map((e) => (
          <text
            key={e.s.userId}
            x={W - PAD.right + 8}
            y={e.ly}
            dominantBaseline="central"
            fontSize="11"
            fontWeight={e.s.me ? 700 : 400}
            fill={e.s.me ? "var(--cv-me)" : "var(--cv-dim)"}
          >
            {truncate(e.s.name, 8)} <tspan className="cv-num">{signedChips(e.v)}</tspan>
          </text>
        ))}
      </svg>
    </div>
  );
}

function niceCeil(v: number) {
  const step = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * step >= v) return m * step;
  return 10 * step;
}

function truncate(s: string, n: number) {
  return s.length > n ? `${s.slice(0, n - 1)}.` : s;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * Dates on day boundaries (midnight Eastern, where the schedule is published),
 * thinned to at most `n` so labels never repeat or crowd.
 */
function dayTicks(start: number, end: number, n: number) {
  const DAY = 86_400_000;
  const ET = 5 * 3600_000;
  const first = Math.ceil((start - ET) / DAY) * DAY + ET;
  const days = Math.max(1, Math.floor((end - first) / DAY) + 1);
  const step = Math.max(1, Math.ceil(days / n));
  const out: { t: number; label: string }[] = [];
  for (let t = first; t <= end; t += step * DAY) {
    const d = new Date(t - ET);
    out.push({ t, label: `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}` });
  }
  return out;
}
