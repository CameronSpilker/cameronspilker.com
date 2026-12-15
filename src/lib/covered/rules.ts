/**
 * League rules that are not about a single bet: who may rebuy (when the
 * league allows it), how a stake is checked, and how the standings are ranked.
 */

/** Every league picks one. 1,000 is the default: a 100 chip bet still matters. */
export const STARTING_CHIPS = [1000, 5000, 10000] as const;
export const DEFAULT_STARTING_CHIPS = 1000;
export const REBUYS_ALLOWED = 1;

/**
 * A rebuy is only there if the league turned it on, and only for someone who
 * is out: no chips left and nothing still riding. With a bet still open they
 * may yet win, so they wait for it.
 */
export function canRebuy(m: { balance: number; inPlay: number; rebuys: number }, rebuysOn: boolean): boolean {
  return rebuysOn && m.balance === 0 && m.inPlay === 0 && m.rebuys < REBUYS_ALLOWED;
}

export type StakeCheck = { ok: true; stake: number } | { ok: false; reason: "not_a_number" | "too_small" | "too_big" };

/** Whole chips, at least one, at most what is in the balance. */
export function checkStake(raw: unknown, balance: number): StakeCheck {
  const n = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw.replace(/,/g, "")) : NaN;
  if (!Number.isFinite(n) || !Number.isInteger(n)) return { ok: false, reason: "not_a_number" };
  if (n < 1) return { ok: false, reason: "too_small" };
  if (n > balance) return { ok: false, reason: "too_big" };
  return { ok: true, stake: n };
}

export type StandingInput = {
  userId: string;
  balance: number;
  /** Stakes on bets that have not settled. */
  inPlay: number;
  /** Chips won or lost on settled bets. A rebuy is not a win. */
  profit: number;
};

export type Standing = StandingInput & { rank: number };

/**
 * Ranked by profit, so a rebuy never lifts anyone up the table: it adds chips
 * to spend, not chips won. Ties share a rank.
 */
export function rankStandings<T extends StandingInput>(rows: T[]): (T & { rank: number })[] {
  const sorted = [...rows].sort((a, b) => b.profit - a.profit || b.balance + b.inPlay - (a.balance + a.inPlay));
  let rank = 0;
  return sorted.map((row, i) => {
    if (i === 0 || row.profit !== sorted[i - 1].profit) rank = i + 1;
    return { ...row, rank };
  });
}

/** Usernames: lower case letters, digits and underscores, 3 to 20 of them. */
export const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/;

export function cleanUsername(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = raw.trim().replace(/^@/, "").toLowerCase();
  return USERNAME_PATTERN.test(name) ? name : null;
}

export function cleanText(raw: unknown, min: number, max: number): string | null {
  if (typeof raw !== "string") return null;
  const text = raw.replace(/\s+/g, " ").trim();
  return text.length >= min && text.length <= max ? text : null;
}

export function cleanStartingChips(raw: unknown): number | null {
  const n = Number(raw);
  return (STARTING_CHIPS as readonly number[]).includes(n) ? n : null;
}
