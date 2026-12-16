import { covered as copy } from "@/content/covered";
import { winChance, type Chance } from "@/lib/covered/chance";
import { formatLine, needs, sideLine } from "@/lib/covered/lines";
import { findSlate } from "@/lib/covered/slates";
import type { Game, Side, Team } from "@/lib/covered/types";
import { TeamLogo } from "./TeamLogo";
import { inkOn, teamHex } from "./BetStub";

/**
 * A game before kickoff: the away team, a gauge of who the spread favours, and
 * the home team. The gauge is a half circle split in the two teams' colours at
 * each side's chance to win, with the favourite's chance as the one big number
 * inside it, so which way a game leans reads at a glance. Under them, each
 * side's line in words, so nobody has to work out what -6.5 asks for.
 */
export function Matchup({ game, picked = [] }: { game: Game; picked?: Side[] }) {
  const chance = game.homeLine === null ? null : winChance(game.homeLine, findSlate(game.slate)?.sport ?? "");
  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)_6.75rem_minmax(0,1fr)] items-start gap-1 px-3 pt-4 min-[381px]:grid-cols-[minmax(0,1fr)_7.5rem_minmax(0,1fr)] min-[381px]:gap-1.5">
        <TeamSide team={game.away} line={game.homeLine === null ? null : sideLine(game.homeLine, "away")} picked={picked.includes("away")} />
        {chance ? <Gauge chance={chance} game={game} /> : <span className="cv-num self-center pt-1 text-center text-sm text-[var(--cv-dim)]">{copy.home.at}</span>}
        <TeamSide team={game.home} line={game.homeLine === null ? null : sideLine(game.homeLine, "home")} picked={picked.includes("home")} />
      </div>
      {game.homeLine !== null && game.home && game.away && <Needs game={game} homeLine={game.homeLine} />}
    </>
  );
}

/** Each side's line and what it needs to cover, favourite first. */
function Needs({ game, homeLine }: { game: Game; homeLine: number }) {
  const sides: Side[] = homeLine < 0 ? ["home", "away"] : ["away", "home"];
  return (
    <dl className="mx-3 mt-3.5 grid grid-cols-[auto_1fr] gap-x-2.5 gap-y-1 border-t-2 border-dashed border-[#d3c6a2] pt-2.5 text-[0.8125rem] leading-snug">
      {sides.map((sd) => {
        const team = game[sd]!;
        const line = sideLine(homeLine, sd);
        return (
          <div key={sd} className="contents">
            <dt className="cv-num text-xs font-bold whitespace-nowrap">
              {team.abbr || team.short} {formatLine(line)}
            </dt>
            <dd>{copy.game.needs(team.short, needs(line))}</dd>
          </div>
        );
      })}
    </dl>
  );
}

/** One team: logo, name and its line, centred. A pick of yours rings the logo in gold. */
function TeamSide({ team, line, picked }: { team: Team | null; line: number | null; picked: boolean }) {
  const name = team?.short ?? copy.game.tbd;
  // A long word cannot wrap, so on a narrow phone a long name gives way to its
  // abbreviation rather than run out of its column.
  const longest = Math.max(...name.split(/\s+/).map((w) => w.length));
  const abbr = team?.abbr && team.abbr !== name ? team.abbr : null;
  const narrow = abbr && longest > 7;
  const medium = abbr && longest > 10;
  return (
    <div className="flex min-w-0 flex-col items-center gap-1.5 text-center">
      <span className={`grid h-12 w-12 place-items-center rounded-full ${picked ? "ring-[3px] ring-[var(--cv-gold)]" : ""}`}>
        <TeamLogo team={team} size={40} />
      </span>
      <span className="flex w-full flex-wrap items-baseline justify-center gap-x-1 text-[0.9375rem] leading-tight font-extrabold">
        <span>
          {medium ? (
            <>
              <span className="sm:hidden">{abbr}</span>
              <span className="hidden sm:inline">{name}</span>
            </>
          ) : narrow ? (
            <>
              <span className="min-[381px]:hidden">{abbr}</span>
              <span className="max-[380px]:hidden">{name}</span>
            </>
          ) : (
            name
          )}
        </span>
        {team?.rank && <span className="cv-num text-[0.6875rem] font-normal text-[var(--cv-dim)]">#{team.rank}</span>}
      </span>
      {line !== null && <span className="cv-num text-sm font-bold text-[var(--cv-dim)]">{formatLine(line)}</span>}
      {picked && <span className="sr-only">{copy.game.yours}</span>}
    </div>
  );
}

const R = 47; // the arc's radius, in a 120 by 66 box
const ARC = `M${60 - R} 60 A${R} ${R} 0 0 1 ${60 + R} 60`;
const LENGTH = Math.PI * R;
const GAP = 1.25; // half the cream gap where the two colours meet
const SLIVER = 4; // the least of the arc either team keeps, so a long shot still shows

/** A team's colour for the arc, or a quiet grey when its colour would vanish on the ticket. */
function arcColor(team: Team | null): string {
  const hex = teamHex(team);
  return inkOn(hex) === "#ffffff" ? hex : "#8c877c";
}

function Gauge({ chance, game }: { chance: Chance; game: Game }) {
  const t = copy.game;
  const away = Math.min(LENGTH - SLIVER - GAP, Math.max(SLIVER + GAP, (LENGTH * chance.away) / 100));
  const fav = chance.favourite;
  const favTeam = fav ? game[fav] : null;
  const label = t.chanceLabel(game.away?.short ?? t.tbd, chance.away, game.home?.short ?? t.tbd, chance.home);
  return (
    <div role="img" aria-label={label} className="flex flex-col items-center">
      <div className="relative h-[3.7rem] w-[6.75rem] min-[381px]:h-[4.125rem] min-[381px]:w-[7.5rem]">
        <svg viewBox="0 0 120 66" className="absolute inset-0 h-full w-full" aria-hidden="true">
          {/* The mark for even, just outside the top of the arc. */}
          <line x1="60" y1="0.5" x2="60" y2="4.5" stroke="var(--cv-dim)" strokeWidth="2" />
          <path d={ARC} fill="none" stroke={arcColor(game.away)} strokeWidth="10" strokeDasharray={`${Math.max(0, away - GAP)} ${LENGTH * 2}`} />
          <path
            d={ARC}
            fill="none"
            stroke={arcColor(game.home)}
            strokeWidth="10"
            strokeDasharray={`0 ${away + GAP} ${LENGTH * 2}`}
          />
        </svg>
        <span className="cv-wide absolute inset-x-0 bottom-0 text-center text-[1.5rem] leading-none">
          {fav ? chance[fav] : 50}
          <span className="text-[0.9375rem]">%</span>
        </span>
      </div>
      <span className="cv-label mt-1.5 text-center text-[0.625rem] leading-tight">
        {favTeam ? t.favToWin(favTeam.abbr || favTeam.short) : t.even}
      </span>
    </div>
  );
}
