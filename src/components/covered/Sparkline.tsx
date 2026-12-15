/**
 * A stack over time, small enough to sit under a balance. The line is in
 * gold; each settled game gets a dot, green if the stack went up on it and
 * red if it went down. The dashed line is where you started.
 *
 * The line stretches to any width (non scaling stroke) and the dots sit on
 * top as round HTML, so they stay round however wide the screen is.
 */
export type SparkPoint = { value: number; delta: number };

export function Sparkline({ start, points, height = 56 }: { start: number; points: SparkPoint[]; height?: number }) {
  const values = [start, ...points.map((p) => p.value)];
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = Math.max(1, (hi - lo) * 0.15);
  const min = lo - pad;
  const span = Math.max(1, hi + pad - min);
  const n = Math.max(1, values.length - 1);
  const x = (i: number) => (values.length === 1 ? (i === 0 ? 0 : 100) : (i / n) * 100);
  const y = (v: number) => 100 - ((v - min) / span) * 100;
  const line = values.length === 1 ? `0,${y(start)} 100,${y(start)}` : values.map((v, i) => `${x(i)},${y(v)}`).join(" ");

  return (
    <div className="relative" style={{ height }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
        <line x1="0" x2="100" y1={y(start)} y2={y(start)} stroke="var(--cv-line)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
        <polyline
          points={line}
          fill="none"
          stroke="var(--cv-gold)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {points.map((p, i) => {
        const last = i === points.length - 1;
        return (
          <span
            key={i}
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              left: `${x(i + 1)}%`,
              top: `${y(p.value)}%`,
              width: last ? 12 : 9,
              height: last ? 12 : 9,
              backgroundColor: p.delta > 0 ? "var(--cv-win)" : p.delta < 0 ? "var(--cv-loss)" : "var(--cv-push)",
              boxShadow: last ? "0 0 0 2px var(--cv-felt)" : undefined,
            }}
          />
        );
      })}
    </div>
  );
}
