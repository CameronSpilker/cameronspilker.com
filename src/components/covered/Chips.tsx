import { chipStack, type Denom } from "@/lib/covered/visual";

/**
 * Covered's chips, drawn rather than pictured, so they stay sharp at any size
 * and take any colour. Two views: a chip seen from above (a button, the
 * balance), and a stack seen from the side (a bet, where height is the
 * amount). Both have a visible edge, a lit face and inserts round the rim, so
 * they read as clay chips on a table rather than flat dots.
 */
export type ChipColor = Denom | "gold" | "purple";

const COLORS: Record<ChipColor, { face: string; light: string; edge: string; insert: string; ink: string }> = {
  big: { face: "#26221c", light: "#4a4338", edge: "#0d0b08", insert: "#f4ead2", ink: "#f7f0dd" },
  mid: { face: "#1f5fbf", light: "#4f8be0", edge: "#123c7c", insert: "#f4ead2", ink: "#ffffff" },
  small: { face: "#c8243a", light: "#ea5666", edge: "#7c111e", insert: "#f4ead2", ink: "#ffffff" },
  gold: { face: "#d9a334", light: "#f6d77f", edge: "#8d6411", insert: "#fff4d6", ink: "#2a1e05" },
  purple: { face: "#7a3fb3", light: "#a573d6", edge: "#4a1f74", insert: "#f4ead2", ink: "#ffffff" },
};

/** Static ids: every copy of a gradient is the same, so repeating one is harmless. */
function Defs({ color }: { color: ChipColor }) {
  const c = COLORS[color];
  return (
    <defs>
      <radialGradient id={`cv-face-${color}`} cx="35%" cy="28%" r="80%">
        <stop offset="0" stopColor={c.light} />
        <stop offset="0.55" stopColor={c.face} />
        <stop offset="1" stopColor={c.edge} />
      </radialGradient>
      <linearGradient id={`cv-side-${color}`} x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stopColor={c.edge} />
        <stop offset="0.35" stopColor={c.face} />
        <stop offset="0.6" stopColor={c.light} />
        <stop offset="1" stopColor={c.edge} />
      </linearGradient>
    </defs>
  );
}

/**
 * One chip from above, tilted just enough to show its edge. `label` goes in
 * the middle: a value on a button, nothing on a balance.
 */
export function Chip3D({
  color = "gold",
  size = 48,
  label,
  className = "",
}: {
  color?: ChipColor;
  size?: number;
  label?: string;
  className?: string;
}) {
  const c = COLORS[color];
  const rim = Array.from({ length: 8 }, (_, i) => i * 45);
  const fs = !label ? 0 : label.length >= 4 ? 19 : label.length === 3 ? 23 : 27;
  return (
    <svg width={size} height={size * 1.07} viewBox="0 0 100 107" aria-hidden="true" className={`shrink-0 ${className}`}>
      <Defs color={color} />
      <ellipse cx="50" cy="101" rx="40" ry="5" fill="rgba(0,0,0,0.28)" />
      {/* The edge, showing below the face. */}
      <circle cx="50" cy="56" r="46" fill={c.edge} />
      {rim.map((a) => (
        <rect key={a} x="45" y="9" width="10" height="13" rx="2" fill={c.insert} opacity="0.55" transform={`rotate(${a} 50 56)`} />
      ))}
      <circle cx="50" cy="50" r="46" fill={`url(#cv-face-${color})`} />
      {rim.map((a) => (
        <rect key={a} x="44" y="4" width="12" height="14" rx="2.5" fill={c.insert} transform={`rotate(${a + 22.5} 50 50)`} />
      ))}
      <circle cx="50" cy="50" r="31" fill="none" stroke={c.insert} strokeWidth="2" strokeDasharray="4 3.2" opacity="0.9" />
      <circle cx="50" cy="50" r="27" fill={c.face} />
      <circle cx="50" cy="50" r="27" fill={`url(#cv-face-${color})`} opacity="0.6" />
      {/* A highlight across the top, where the light hits. */}
      <path d="M18 34 A36 36 0 0 1 70 16" fill="none" stroke="#fff" strokeOpacity="0.28" strokeWidth="4" strokeLinecap="round" />
      {label && (
        <text
          x="50"
          y="51"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={fs}
          fontWeight="900"
          fill={c.ink}
          style={{ fontFamily: "var(--font-archivo)", fontStretch: "112%" }}
        >
          {label}
        </text>
      )}
    </svg>
  );
}

/** The chip glyph that stands in for a currency sign next to a number. */
export function Chip({ className = "", color = "gold" }: { className?: string; color?: ChipColor }) {
  const c = COLORS[color];
  return (
    <svg viewBox="0 0 20 21" aria-hidden="true" className={`inline-block h-[0.9em] w-[0.86em] shrink-0 align-[-0.08em] ${className}`}>
      <Defs color={color} />
      <circle cx="10" cy="11" r="9" fill={c.edge} />
      <circle cx="10" cy="10" r="9" fill={`url(#cv-face-${color})`} />
      <circle cx="10" cy="10" r="5.8" fill="none" stroke={c.insert} strokeWidth="1.3" strokeDasharray="2 1.5" />
    </svg>
  );
}

const W = 34; // a chip's width, side on
const RY = 7; // how much of its face shows
const T = 6; // its thickness

/**
 * An amount as a pile of chips seen from the side: one tall column per ten
 * chips, so a small bet is a short stack and a big one is a pile. The pile is
 * scaled by `scale`; `rows` fixes the height (in chips) so a growing stack
 * does not push the layout around.
 */
export function ChipStack({
  amount,
  startingChips,
  scale = 1,
  rows,
  maxColumns = 4,
  className = "",
}: {
  amount: number;
  startingChips: number;
  scale?: number;
  rows?: number;
  maxColumns?: number;
  className?: string;
}) {
  const { columns, overflow } = chipStack(amount, startingChips, maxColumns);
  const tallest = Math.max(rows ?? 0, ...columns.map((c) => c.length), 1);
  const gap = 5;
  const width = Math.max(1, columns.length) * (W + gap) - gap + 4;
  const height = tallest * T + RY * 2 + 6;
  const base = height - RY - 4;
  const used = new Set(columns.flat());

  return (
    <span className={`inline-flex items-end gap-1 ${className}`}>
      <svg width={width * scale} height={height * scale} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="shrink-0 overflow-visible">
        {[...used].map((d) => (
          <Defs key={d} color={d} />
        ))}
        {columns.length > 0 && <ellipse cx={width / 2} cy={base + RY - 1} rx={width / 2 + 2} ry={RY * 0.7} fill="rgba(0,0,0,0.22)" />}
        {columns.map((col, ci) =>
          col.map((d, i) => {
            const c = COLORS[d];
            // A hand stacked pile is never quite straight.
            const cx = 2 + ci * (W + gap) + W / 2 + (((i * 7 + ci * 3) % 5) - 2) * 0.5;
            const y = base - i * T;
            const top = i === col.length - 1;
            return (
              <g key={`${ci}-${i}`} className="cv-drop">
                <ellipse cx={cx} cy={y} rx={W / 2} ry={RY} fill={c.edge} />
                <rect x={cx - W / 2} y={y - T} width={W} height={T} fill={`url(#cv-side-${d})`} />
                {[-0.62, -0.18, 0.26, 0.7].map((f) => (
                  <rect key={f} x={cx + (f * W) / 2 - 2} y={y - T + 0.5} width={4} height={T - 1} fill={c.insert} opacity={0.85} />
                ))}
                <ellipse cx={cx} cy={y - T} rx={W / 2} ry={RY} fill={top ? `url(#cv-face-${d})` : c.face} />
                {top && (
                  <ellipse
                    cx={cx}
                    cy={y - T}
                    rx={W / 2 - 5}
                    ry={RY - 2.2}
                    fill="none"
                    stroke={c.insert}
                    strokeWidth="1.2"
                    strokeDasharray="2.4 1.8"
                  />
                )}
              </g>
            );
          }),
        )}
      </svg>
      {overflow > 0 && <span className="cv-num pb-1 text-xs font-bold text-[var(--cv-dim)]">+{overflow}</span>}
    </span>
  );
}
