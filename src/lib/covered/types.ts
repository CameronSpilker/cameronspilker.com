/**
 * Shapes shared by Covered's rules, its server code and its pages.
 *
 * A line is always stored from the home team's side: -1.5 means the home team
 * is favoured by a point and a half. A bet keeps the line from its own side,
 * copied at the moment it was placed, so a line that moves later never changes
 * a bet that is already in.
 */
export type Side = "home" | "away";

/** pre: not started. in: being played. post: final. void: called off, bets refunded. */
export type GameState = "pre" | "in" | "post" | "void";

export type BetStatus = "open" | "won" | "lost" | "push" | "void";
export type BetResult = Exclude<BetStatus, "open">;

export type Team = {
  id: string;
  /** "BYU", "Indiana": what a card has room for. */
  short: string;
  /** "BYU Cougars". */
  name: string;
  abbr: string;
  logo: string | null;
  /** Hex without the hash, as ESPN sends it. */
  color: string | null;
  rank: number | null;
};

export type Game = {
  id: string;
  slate: string;
  kickoff: string;
  /** The playoff round as ESPN headlines it. */
  round: string;
  venue: string | null;
  network: string | null;
  home: Team | null;
  away: Team | null;
  /** From the home side. Null until a book posts one. */
  homeLine: number | null;
  state: GameState;
  homeScore: number | null;
  awayScore: number | null;
};
