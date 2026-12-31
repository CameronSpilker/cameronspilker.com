/**
 * League rules that are not about a single bet: how many chips can be added
 * to everyone, how a stake is checked, and how the standings are ranked.
 */

/** Every league picks one. 1,000 is the default: a 100 chip bet still matters. */
export const STARTING_CHIPS = [1000, 5000, 10000] as const;
export const DEFAULT_STARTING_CHIPS = 1000;
/** The most chips one press adds to each player, and the most a league ever adds. */
export const MAX_ADDED_AT_ONCE = 100_000;
export const MAX_ADDED_TOTAL = 1_000_000;

/** Chips to add to every player: a whole number from 1 to 100,000, commas allowed. */
export function cleanAddedChips(raw: unknown): number | null {
  if (typeof raw !== "string") return null;
  const text = raw.trim().replace(/,/g, "");
  if (!/^\d{1,6}$/.test(text)) return null;
  const n = Number(text);
  return n >= 1 && n <= MAX_ADDED_AT_ONCE ? n : null;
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
  /** Chips won or lost on settled bets. Chips added are not a win. */
  profit: number;
};

export type Standing = StandingInput & { rank: number };

/**
 * Ranked by profit, so added chips never lift anyone up the table: they are
 * chips to spend, not chips won. Ties share a rank.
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
