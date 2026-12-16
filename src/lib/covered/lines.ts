/**
 * The betting rules, as pure functions.
 *
 * Covered pays even money on point spreads: win and you get your stake back
 * twice, lose and you get nothing, land exactly on the number (a push) and you
 * get your stake back.
 */
import type { BetResult, Side } from "./types.ts";

/** The line from one side, given the line from the home side. Never -0. */
export function sideLine(homeLine: number, side: Side): number {
  const line = side === "home" ? homeLine : -homeLine;
  return line === 0 ? 0 : line;
}

/**
 * "-1.5", "+7", "PK". Written with a real minus sign, which lines up with the
 * plus in a tabular font where a hyphen would not.
 */
export function formatLine(line: number): string {
  if (line === 0) return "PK";
  const n = Math.abs(line);
  const text = Number.isInteger(n) ? String(n) : n.toFixed(1);
  return line > 0 ? `+${text}` : `−${text}`;
}

/** How a bet on `side` at `line` ends, given a final score. */
export function grade(side: Side, line: number, homeScore: number, awayScore: number): Exclude<BetResult, "void"> {
  const margin = side === "home" ? homeScore - awayScore : awayScore - homeScore;
  const against = margin + line;
  if (against > 0) return "won";
  if (against < 0) return "lost";
  return "push";
}

/** Chips back when a bet settles. Even money, so a win doubles the stake. */
export function payout(stake: number, result: BetResult): number {
  if (result === "won") return stake * 2;
  if (result === "push" || result === "void") return stake;
  return 0;
}

/**
 * What has to happen for a bet to win, in words, so the slip never asks
 * anyone to do arithmetic with a half point.
 *
 *   BYU -1.5    BYU wins by 2 or more
 *   IU +1.5     Indiana wins, or loses by 1
 *   TEX -7      Texas wins by 8 or more (push if exactly 7)
 */
export function coverRule(team: string, line: number): { win: string; push: string | null } {
  if (line === 0) return { win: `${team} ${needs(line)}`, push: `If it ends in a tie, you get your chips back.` };
  const whole = Number.isInteger(line);
  if (line < 0) {
    return {
      win: `${team} ${needs(line)}`,
      push: whole ? `If ${team} wins by exactly ${-line}, you get your chips back.` : null,
    };
  }
  return { win: `${team} ${needs(line)}`, push: whole ? `If ${team} loses by exactly ${line}, you get your chips back.` : null };
}

/**
 * What a side needs for its bet to win, without the team's name: "wins by 7
 * or more" for -6.5, "wins, or loses by 6 or fewer" for +6.5. The card puts a
 * team's name in front; the slip's team buttons use it alone.
 */
export function needs(line: number): string {
  const { lead, margin } = needParts(line);
  return lead + margin;
}

/**
 * The same words split where the margin starts, so a card can set the margin
 * in bold: "wins by " and "7 or more". The margin is empty when a win is all
 * a side needs.
 */
export function needParts(line: number): { lead: string; margin: string } {
  if (line < 0) return { lead: "wins by ", margin: `${Math.floor(-line) + 1} or more` };
  const most = line === 0 ? 0 : Math.ceil(line) - 1;
  if (most === 0) return { lead: "wins", margin: "" };
  return { lead: "wins, or loses by ", margin: most === 1 ? "1" : `${most} or fewer` };
}

/** 1234567 to "1,234,567". Written out so server and browser always agree. */
export function chips(n: number): string {
  const sign = n < 0 ? "−" : "";
  return sign + String(Math.abs(Math.trunc(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** "+250", "−100", "0": a change in chips. */
export function signedChips(n: number): string {
  if (n > 0) return `+${chips(n)}`;
  return chips(n);
}
