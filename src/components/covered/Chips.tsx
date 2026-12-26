import { chipStack, type Denom, type StackColumn } from "@/lib/covered/visual";

/**
 * Covered's chips, drawn rather than pictured. Flat colours and hard edges:
 * depth comes from a solid edge band under each chip, not from gradients or
 * blur, so they stay crisp at any size.
 *
 * Every value has its own colour, the same in a stack, on a slip button and
 * on the table: 250 purple, 100 black, 50 red, 25 blue, 5 white, 1 grey.
 */
export type ChipColor = Denom | "gold";

const COLORS: Record<ChipColor, { face: string; edge: string; insert: string; ink: string }> = {
  c250: { face: "#6d3bb0", edge: "#45227a", insert: "#f4ead2", ink: "#ffffff" },
  c100: { face: "#26221c", edge: "#0b0a08", insert: "#f4ead2", ink: "#f7f0dd" },
  c50: { face: "#c8243a", edge: "#841324", insert: "#f4ead2", ink: "#ffffff" },
  c25: { face: "#1f5fbf", edge: "#113c80", insert: "#f4ead2", ink: "#ffffff" },
  c5: { face: "#f3eee2", edge: "#b3a98f", insert: "#1f5fbf", ink: "#1d1a14" },
  c1: { face: "#8c877c", edge: "#5a564e", insert: "#f4ead2", ink: "#ffffff" },
  gold: { face: "#dfa62f", edge: "#94690f", insert: "#fff4d6", ink: "#2a1e05" },
};

/** 250 stays 250; 1,250 becomes 1.2K, so it fits on a chip. */
export function chipLabel(n: number): string {
  if (n < 1000) return String(n);
  const k = n / 1000;
  return `${Number.isInteger(k) ? k : (Math.floor(k * 10) / 10).toFixed(1)}K`;
}

/** One chip from above, with its edge showing underneath. */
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
  const rim = [0, 45, 90, 135, 180, 225, 270, 315];
  const fs = !label ? 0 : label.length >= 4 ? 19 : label.length === 3 ? 23 : 27;
  return (
    <svg width={size} height={size * 1.07} viewBox="0 0 100 107" aria-hidden="true" className={`shrink-0 ${className}`}>
      <circle cx="50" cy="56" r="46" fill={c.edge} />
      <circle cx="50" cy="50" r="46" fill={c.face} />
      {rim.map((a) => (
        <rect key={a} x="44" y="4" width="12" height="14" rx="2" fill={c.insert} transform={`rotate(${a + 22.5} 50 50)`} />
      ))}
      <circle cx="50" cy="50" r="31" fill="none" stroke={c.insert} strokeWidth="2.5" strokeDasharray="5 3.5" />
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
      <circle cx="10" cy="11" r="9" fill={c.edge} />
      <circle cx="10" cy="10" r="9" fill={c.face} />
      <circle cx="10" cy="10" r="5.8" fill="none" stroke={c.insert} strokeWidth="1.4" strokeDasharray="2 1.5" />
    </svg>
  );
}

const W = 34; // a chip's width, side on
const RY = 7; // how much of its face shows
const T = 6; // its thickness
const GAP = 6;
const TALLEST = 8; // a column never draws more than this; the count says the rest

/**
 * Chips seen from the side, one column per value, biggest on the left:
 * exactly the chips that make up the amount. Pass `columns` to draw a given
 * set of chips (what was tapped in the slip), or `amount` to make it up from
 * the fewest chips. A column taller than eight is drawn at eight with its
 * count beside it, so a big bet never turns into a tower. With `labels`, the
 * top chip shows its value and a column of several shows how many.
 */
export function ChipStack({
  amount = 0,
  startingChips,
  columns: given,
  scale = 1,
  rows,
  labels = false,
  className = "",
}: {
  amount?: number;
  startingChips: number;
  columns?: StackColumn[];
  scale?: number;
  /** Fix the height (in chips) so a stack growing in place does not move the layout. */
  rows?: number;
  labels?: boolean;
  className?: string;
}) {
  const columns = given ?? chipStack(amount, startingChips);
  const tallest = Math.max(rows ?? 0, ...columns.map((c) => Math.min(TALLEST, c.count)), 1);
  const width = Math.max(1, columns.length) * (W + GAP) - GAP + 2;
  const foot = labels ? 13 : 0;
  const height = tallest * T + RY * 2 + 4 + foot;
  const base = height - RY - 2 - foot;

  return (
    <svg
      width={width * scale}
      height={height * scale}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      className={`shrink-0 overflow-visible ${className}`}
    >
      {columns.map((col, ci) => {
        const c = COLORS[col.denom];
        const shown = Math.min(TALLEST, col.count);
        const cx = 1 + ci * (W + GAP) + W / 2;
        const topY = base - shown * T;
        return (
          <g key={col.denom}>
            {Array.from({ length: shown }, (_, i) => {
              const y = base - i * T;
              return (
                <g key={i} className="cv-drop">
                  <ellipse cx={cx} cy={y} rx={W / 2} ry={RY} fill={c.edge} />
                  <rect x={cx - W / 2} y={y - T} width={W} height={T} fill={c.edge} />
                  {[-0.62, -0.18, 0.26, 0.7].map((f) => (
                    <rect key={f} x={cx + (f * W) / 2 - 2} y={y - T + 1} width={4} height={T - 2} fill={c.insert} />
                  ))}
                  <ellipse cx={cx} cy={y - T} rx={W / 2} ry={RY} fill={c.face} stroke={c.edge} strokeWidth="0.75" />
                </g>
              );
            })}
            <ellipse cx={cx} cy={topY} rx={W / 2 - 5} ry={RY - 2.3} fill="none" stroke={c.insert} strokeWidth="1.2" strokeDasharray="2.4 1.8" />
            {labels && (
              <>
                <text
                  x={cx}
                  y={topY + 0.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="7.5"
                  fontWeight="800"
                  fill={c.ink}
                  style={{ fontFamily: "var(--font-plex-mono)" }}
                >
                  {chipLabel(col.value)}
                </text>
                {col.count > 1 && (
                  <text
                    x={cx}
                    y={height - 2}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="700"
                    fill="currentColor"
                    style={{ fontFamily: "var(--font-plex-mono)" }}
                  >
                    ×{col.count}
                  </text>
                )}
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/**
 * The O in the wordmark: a 50 chip from above, sized to the letters around it.
 * Drawn finer than Chip3D (a rim line, eight inserts, a dashed ring and an
 * inlaid centre) since it sits at the largest sizes the name is set in.
 * Its height is in em, so it follows the wordmark's font size.
 */
export function ChipO({ color = "c50", className = "" }: { color?: ChipColor; className?: string }) {
  const c = COLORS[color];
  return (
    <svg
      viewBox="0 0 100 106"
      aria-hidden="true"
      className={`inline-block h-[0.8em] w-[0.755em] shrink-0 align-[-0.07em] ${className}`}
    >
      <circle cx="50" cy="56" r="48" fill={c.edge} />
      <circle cx="50" cy="50" r="48" fill={c.face} />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <rect key={a} x="44.5" y="2" width="11" height="15" rx="1.5" fill={c.insert} transform={`rotate(${a + 22.5} 50 50)`} />
      ))}
      <circle cx="50" cy="50" r="33" fill="none" stroke={c.insert} strokeWidth="2.2" strokeDasharray="5 3.2" />
      <circle cx="50" cy="50" r="27" fill={c.edge} />
      <circle cx="50" cy="50" r="24" fill={c.face} />
    </svg>
  );
}
