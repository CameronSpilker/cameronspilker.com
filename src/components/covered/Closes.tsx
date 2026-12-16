import type { ReactNode } from "react";
import { covered as copy } from "@/content/covered";
import type { LockStage } from "@/lib/covered/kickoff";
import { until } from "./Countdown";
import { Clock, Lock } from "./Icons";

/*
 * How a game says that betting closes at kickoff, louder as it nears (see
 * lockStage). These draw from a time already ticking in the parent, so a
 * card's pill, outline and strip all change together.
 */

/** "Closes in 3d 4h": quiet far out, gold inside 12 hours, red with a blinking clock in the last hour. */
export function ClosesPill({ kickoff, now, stage }: { kickoff: string; now: number; stage: LockStage }) {
  const t = copy.game;
  if (stage === "closed") {
    return (
      <span className="cv-pill cv-closes shrink-0" data-stage="closed">
        <Lock size={12} /> {t.closed}
      </span>
    );
  }
  return (
    <time dateTime={kickoff} className="cv-pill cv-closes shrink-0" data-stage={stage}>
      <Clock size={13} className={stage === "last" ? "cv-tick" : ""} /> {t.closesIn(until(Date.parse(kickoff) - now))}
    </time>
  );
}

/** Rings a ticket in gold, then red, as kickoff nears. */
export function LockFrame({ stage, children }: { stage: LockStage; children: ReactNode }) {
  return (
    <div className="cv-lock" data-stage={stage}>
      {children}
    </div>
  );
}

/** The strip along the foot of a ticket inside 12 hours: when it locks, then last call. */
export function LockStrip({ stage }: { stage: LockStage }) {
  const t = copy.game;
  if (stage !== "soon" && stage !== "last") return null;
  return (
    <p className="cv-lockstrip" data-stage={stage}>
      {stage === "last" ? <Clock size={14} className="cv-tick" /> : <Lock size={14} />}
      {stage === "last" ? t.lastCall : t.locksAtKickoff}
    </p>
  );
}

/** The small words after Bet on the button, inside 12 hours. */
export function BetTime({ kickoff, now, stage }: { kickoff: string; now: number; stage: LockStage }) {
  if (stage !== "soon" && stage !== "last") return null;
  const left = until(Date.parse(kickoff) - now);
  return <span className="cv-num text-xs font-bold opacity-75">· {stage === "last" ? copy.game.betLeft(left) : copy.game.betClosesIn(left)}</span>;
}

/** Where the Bet button was, once a game has kicked off: a dashed slot you cannot press. */
export function Shut() {
  return (
    <p className="cv-shut">
      <Lock size={14} /> {copy.game.shut}
    </p>
  );
}
