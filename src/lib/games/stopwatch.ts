/**
 * Stopwatch: start the clock, stop it as close to the target as you can. The
 * digits go dark partway through, so the rest is counted in your head.
 *
 * Pure: the page owns the animation frame and the timing, and hands in
 * elapsed milliseconds. Everything here works in hundredths of a second,
 * which is what the readout shows.
 */

/** The targets, in seconds. */
export const TARGETS = [5, 10, 30] as const;
export type Target = (typeof TARGETS)[number];
export const DEFAULT_TARGET: Target = 10;

/** The digits go dark after this long. */
export const HIDE_AFTER_MS = 3000;

/** Elapsed milliseconds as whole hundredths, the way the readout rounds them. */
export function toHundredths(ms: number): number {
  return Math.floor(Math.max(0, ms) / 10);
}

/** Hundredths as the readout shows them: "9.87", "10.00", "1:02.30" past a minute. */
export function format(h: number): string {
  const total = Math.max(0, Math.floor(h));
  const cs = String(total % 100).padStart(2, "0");
  const s = Math.floor(total / 100);
  if (s < 60) return `${s}.${cs}`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}.${cs}`;
}

/** How far off a stop was, in signed hundredths: negative is early, positive is late. */
export function miss(stoppedH: number, target: Target): number {
  return stoppedH - target * 100;
}

export type Grade = "perfect" | "sharp" | "close" | "off" | "lost";

/** A grade for a miss, by how far off it was either way. */
export function grade(missH: number): Grade {
  const off = Math.abs(missH);
  if (off === 0) return "perfect";
  if (off <= 5) return "sharp";
  if (off <= 25) return "close";
  if (off <= 100) return "off";
  return "lost";
}

/** The closest stop for each target, as signed hundredths. Kept in this browser only. */
export type Bests = Partial<Record<Target, number>>;

/** True when this stop beats the saved best for its target. A tie keeps the older one. */
export function isBest(bests: Bests, target: Target, missH: number): boolean {
  const old = bests[target];
  return old === undefined || Math.abs(missH) < Math.abs(old);
}

/** Read saved bests back, dropping anything malformed. Never throws. */
export function parseBests(raw: unknown): Bests {
  const out: Bests = {};
  if (typeof raw !== "object" || raw === null) return out;
  for (const t of TARGETS) {
    const v = (raw as Record<string, unknown>)[String(t)];
    if (typeof v === "number" && Number.isInteger(v) && Math.abs(v) < 100_000) out[t] = v;
  }
  return out;
}
