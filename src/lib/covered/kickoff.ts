/**
 * How loudly a game says that betting closes at kickoff. Far out it is calm;
 * inside SOON_MS the ticket gets a gold outline; inside LAST_MS it turns red
 * and its clock blinks; from kickoff on it is closed.
 */
export const SOON_MS = 12 * 60 * 60 * 1000;
export const LAST_MS = 60 * 60 * 1000;

export type LockStage = "calm" | "soon" | "last" | "closed";

export function lockStage(kickoff: number, now: number): LockStage {
  const left = kickoff - now;
  if (!(left > 0)) return "closed";
  if (left <= LAST_MS) return "last";
  if (left <= SOON_MS) return "soon";
  return "calm";
}
