import { covered as copy } from "@/content/covered";
import type { Badge, StreakTier } from "@/lib/covered/badges";
import { Avatar } from "./Avatar";

/**
 * Badges, drawn as chips from the table. Three flame chips in one red that
 * gets brighter, bigger and hotter with the streak, and one gold chip with a
 * crown for the chip leader, which is the only gold badge and has the most
 * going on. The shapes are flat like every other chip: the light band, rays
 * and sparkles are hard-edged shapes that move, not glows. Every motion is in
 * covered.css under `.cv-b-*`, and stops when the phone asks for less motion.
 */

const FLAME = {
  warm: { face: "#7d5a57", edge: "#4f3836", insert: "#c9bead", outer: "#b98f6a", inner: "#dcc6a4", scale: 0.8 },
  hot: { face: "#c02a38", edge: "#7c1622", insert: "#f4ead2", outer: "#ff8a2a", inner: "#ffd27a", scale: 0.9 },
  fire: { face: "#f0283a", edge: "#97101e", insert: "#fff6dc", outer: "#ffb020", inner: "#fff3c4", scale: 1 },
} as const;

const GOLD = { face: "#f6bb2c", edge: "#94640a", insert: "#fff6da" };

/**
 * One clip for every chip face. Each chip draws its face at the same place in
 * its own coordinates, so the first definition on the page serves them all.
 */
const FACE_CLIP = "cv-badge-face";

function Rim({ insert, small, gems = false }: { insert: string; small: boolean; gems?: boolean }) {
  const angles = small ? [0, 60, 120, 180, 240, 300] : [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <>
      {angles.map((a) => (
        <g key={a} transform={`rotate(${a + 22.5} 50 50)`}>
          <rect x="44" y="4" width="12" height={small ? 15 : 14} rx="2" fill={insert} />
          {gems && !small && <circle cx="50" cy="11" r="3" fill="#e0283a" />}
        </g>
      ))}
      {!small && <circle cx="50" cy="50" r="31" fill="none" stroke={insert} strokeWidth="2.5" strokeDasharray="5 3.5" />}
    </>
  );
}

function FlameShape({ outer, inner }: { outer: string; inner: string }) {
  return (
    <>
      <path
        d="M50 20 C55 31 67 38 67 55 C67 68 59 76 50 76 C41 76 33 68 33 57 C33 47 39 43 41 34 C44 41 45 45 47 47 C49 38 48 29 50 20 Z"
        fill={outer}
      />
      <path
        d="M50 44 C53 51 59 54 59 62 C59 68 55 72 50 72 C45 72 41 68 41 63 C41 57 45 55 46 50 C48 53 49 54 50 55 C51 51 50 48 50 44 Z"
        fill={inner}
      />
    </>
  );
}

/** Flame tongues standing on the rim, pointing out, each flickering on its own beat. */
function Aura({ count, tall, outer, inner }: { count: number; tall: number; outer: string; inner?: string }) {
  return (
    <>
      {Array.from({ length: count }, (_, k) => {
        const a = (360 / count) * k + (count === 12 ? 15 : 22.5);
        const h = tall * (k % 2 ? 0.8 : 1);
        const delay = `-${((k * 0.37) % 1).toFixed(2)}s`;
        return (
          <g key={k} transform={`rotate(${a} 50 50)`}>
            <path
              className="cv-b-flicker"
              style={{ animationDelay: delay }}
              d={`M50 10 C43 ${10 - h * 0.35} 46 ${10 - h * 0.75} 50 ${10 - h} C54 ${10 - h * 0.75} 57 ${10 - h * 0.35} 50 10 Z`}
              fill={outer}
            />
            {inner && (
              <path
                className="cv-b-flicker"
                style={{ animationDelay: delay }}
                d={`M50 10 C46 ${10 - h * 0.25} 48 ${10 - h * 0.5} 50 ${10 - h * 0.62} C52 ${10 - h * 0.5} 54 ${10 - h * 0.25} 50 10 Z`}
                fill={inner}
              />
            )}
          </g>
        );
      })}
    </>
  );
}

/** A hard-edged band of light that sweeps across the face now and then. */
function Shine() {
  return (
    <>
      <clipPath id={FACE_CLIP}>
        <circle cx="50" cy="50" r="46" />
      </clipPath>
      <g clipPath={`url(#${FACE_CLIP})`}>
        <g className="cv-b-sweep">
          <rect x="-30" y="-20" width="16" height="140" fill="#ffffff" opacity="0.38" transform="rotate(25 50 50)" />
          <rect x="-8" y="-20" width="6" height="140" fill="#ffffff" opacity="0.38" transform="rotate(25 50 50)" />
        </g>
      </g>
    </>
  );
}

function Sparkle({ x, y, r, delay }: { x: number; y: number; r: number; delay: number }) {
  const k = r * 0.28;
  return (
    <path
      className="cv-b-twinkle"
      style={{ animationDelay: `-${delay}s` }}
      d={`M${x} ${y - r} L${x + k} ${y - k} L${x + r} ${y} L${x + k} ${y + k} L${x} ${y + r} L${x - k} ${y + k} L${x - r} ${y} L${x - k} ${y - k} Z`}
      fill="#fffbe8"
    />
  );
}

/** The count on a tab under a big chip. */
function CountTab({ n, edge }: { n: number; edge: string }) {
  const wide = n >= 10;
  return (
    <>
      <rect x={wide ? 27 : 32} y="86" width={wide ? 46 : 36} height="22" rx="11" fill="#f7f0dd" stroke={edge} strokeWidth="3" />
      <text
        x="50"
        y="97.5"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="17"
        fontWeight="900"
        fill="#1d1a14"
        style={{ fontFamily: "var(--font-archivo)", fontStretch: "112%" }}
      >
        {n}
      </text>
    </>
  );
}

/**
 * A flame chip. `small` is the version that sits on a picture: fewer rim
 * inserts, no inner ring, a bigger flame, so it still reads at 20 pixels.
 */
export function StreakChip({ tier, n, size, small = false }: { tier: StreakTier; n: number; size: number; small?: boolean }) {
  const c = FLAME[tier];
  const tall = tier === "fire" ? (small ? 30 : 32) : small ? 20 : 21;
  return (
    <svg
      width={size}
      height={size}
      viewBox="-25 -25 150 150"
      role="img"
      aria-label={copy.badges.streakLabel(copy.badges[tier], n)}
      className="block shrink-0 overflow-visible"
    >
      <g transform={`translate(50 50) scale(${c.scale}) translate(-50 -50)`}>
        {tier !== "warm" && (
          <g className={tier === "fire" ? "cv-b-spin" : undefined}>
            <Aura
              count={tier === "fire" ? 12 : 8}
              tall={tall}
              outer={tier === "fire" ? "#ff5a1a" : c.outer}
              inner={tier === "fire" ? "#ffc23a" : undefined}
            />
          </g>
        )}
        <circle cx="50" cy="56" r="46" fill={c.edge} />
        <circle cx="50" cy="50" r="46" fill={c.face} />
        <Rim insert={c.insert} small={small} />
        <g transform={`translate(50 50) scale(${small ? 1.05 : 0.82}) translate(-50 -50)`}>
          <g className={tier === "warm" ? undefined : "cv-b-core"}>
            <FlameShape outer={c.outer} inner={c.inner} />
          </g>
        </g>
        {tier === "fire" && <Shine />}
        {!small && <CountTab n={n} edge={c.edge} />}
        {tier === "fire" && !small && (
          <>
            <rect className="cv-b-spark" x="20" y="8" width="4" height="4" fill="#ffc23a" />
            <rect className="cv-b-spark" style={{ animationDelay: "-0.6s" }} x="78" y="14" width="3" height="3" fill="#ff8a2a" />
            <rect className="cv-b-spark" style={{ animationDelay: "-1.1s" }} x="64" y="2" width="3" height="3" fill="#ffd27a" />
          </>
        )}
      </g>
    </svg>
  );
}

function Crown({ sparkle }: { sparkle: boolean }) {
  return (
    <>
      <path d="M27 67 L22 34 L38 48 L50 24 L62 48 L78 34 L73 67 Z" fill="#2a1e05" />
      <rect x="27" y="64" width="46" height="10" rx="2" fill="#2a1e05" />
      <rect x="30" y="67" width="40" height="3" fill="#f6bb2c" />
      <circle cx="22" cy="32" r="3.8" fill="#2a1e05" />
      <circle cx="50" cy="22" r="3.8" fill="#2a1e05" />
      <circle cx="78" cy="32" r="3.8" fill="#2a1e05" />
      <path d="M50 47 L55 54 L50 61 L45 54 Z" fill="#e0283a" />
      <circle cx="37" cy="57" r="3.4" fill="#1f5fbf" />
      <circle cx="63" cy="57" r="3.4" fill="#1f5fbf" />
      {sparkle && <Sparkle x={52} y={50} r={4} delay={0.3} />}
    </>
  );
}

function Rays({ n, len, w, fill }: { n: number; len: number; w: number; fill: string }) {
  return (
    <>
      {Array.from({ length: n }, (_, k) => (
        <path key={k} d={`M50 50 L${50 - w} ${50 - len} L${50 + w} ${50 - len} Z`} fill={fill} transform={`rotate(${k * (360 / n)} 50 50)`} />
      ))}
    </>
  );
}

/**
 * The chip leader's crown chip. The big one has the lot: two rings of rays
 * turning against each other, rings of light pulsing out, a jewelled rim, a
 * ribbon, sparkles, the light band and a coin flip every few seconds. The
 * small one keeps the pulse, the shine and the flip.
 */
export function LeaderChip({ size, small = false }: { size: number; small?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="-25 -25 150 150" role="img" aria-label={copy.badges.leader} className="block shrink-0 overflow-visible">
      {!small && (
        <>
          <g className="cv-b-rays">
            <Rays n={16} len={74} w={4} fill="#e8b84a" />
          </g>
          <g className="cv-b-rays-back">
            <Rays n={16} len={58} w={2.2} fill="#fff4d6" />
          </g>
        </>
      )}
      <circle className="cv-b-pulse" cx="50" cy="50" r="48" fill="none" stroke="#ffd75e" strokeWidth={small ? 6 : 3} />
      {!small && <circle className="cv-b-pulse" style={{ animationDelay: "-1.1s" }} cx="50" cy="50" r="48" fill="none" stroke="#fff4d6" strokeWidth="2" />}
      <g className="cv-b-flip">
        <circle cx="50" cy="64" r="46" fill="#4a3104" />
        <circle cx="50" cy="58" r="46" fill={GOLD.edge} />
        <circle cx="50" cy="50" r="46" fill={GOLD.face} />
        <Rim insert={GOLD.insert} small={small} gems />
        <g transform={`translate(50 50) scale(${small ? 1.1 : 0.86}) translate(-50 -50)`}>
          <Crown sparkle={!small} />
        </g>
        <Shine />
      </g>
      {!small && (
        <>
          <path d="M2 93 L16 93 L16 111 L9 107 L2 111 Z" fill="#97101e" />
          <path d="M98 93 L84 93 L84 111 L91 107 L98 111 Z" fill="#97101e" />
          <rect x="10" y="88" width="80" height="20" rx="3" fill="#e0283a" />
          <text
            x="50"
            y="98.5"
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="13"
            fontWeight="900"
            fill="#fff6da"
            style={{ fontFamily: "var(--font-archivo)", fontStretch: "125%", letterSpacing: "1.5px" }}
          >
            {copy.badges.ribbon}
          </text>
          <Sparkle x={0} y={6} r={10} delay={0} />
          <Sparkle x={102} y={18} r={8} delay={0.6} />
          <Sparkle x={96} y={82} r={9} delay={1.2} />
          <Sparkle x={-2} y={72} r={7} delay={1.7} />
          <Sparkle x={70} y={-14} r={6} delay={0.9} />
          <Sparkle x={24} y={-12} r={5} delay={2.1} />
        </>
      )}
    </svg>
  );
}

/**
 * Place chips: a chip for where someone stands, gold, silver and bronze for
 * the top three and one greyed out chip for every place after that. They share the badges'
 * build (face, solid edge underneath, rim inserts) but hold still: motion is
 * kept for streaks and the crown. A solid cream centre with the place as a
 * big number and a small "ST", "ND" or "RD" keeps one from reading as a bet
 * chip of that value; past third it is the number alone. Their gold is a duller metal than the crown's.
 */
const PLACE = [
  { face: "#d9ad3c", edge: "#8a6410", insert: "#fff4d6", ink: "#2a1e05" },
  { face: "#b7bcc4", edge: "#6c717a", insert: "#f7f7f4", ink: "#1d1f24" },
  { face: "#bd7a3e", edge: "#6f3f15", insert: "#fbe9d4", ink: "#2b1707" },
] as const;
const PLAIN = { face: "#9c9a93", edge: "#5f5d57", insert: "#ece8de", ink: "#3a3833" };

/**
 * One place chip. `small` drops the suffix and uses fewer rim inserts so the
 * number still reads at 24 pixels; at that size it fits beside a name.
 */
export function PlaceChip({ place, size, small = false }: { place: number; size: number; small?: boolean }) {
  const podium = place >= 1 && place <= 3;
  const c = podium ? PLACE[place - 1] : PLAIN;
  const digits = String(place).length;
  const tag = !small && podium;
  const num = tag ? 32 : digits > 1 ? 30 : 38;
  return (
    <svg width={size} height={size * 1.06} viewBox="0 0 100 106" role="img" aria-label={copy.badges.place(place)} className="block shrink-0">
      <circle cx="50" cy="56" r="46" fill={c.edge} />
      <circle cx="50" cy="50" r="46" fill={c.face} />
      <Rim insert={c.insert} small={small} />
      <circle cx="50" cy="50" r={tag ? 26 : 30} fill={c.insert} stroke={c.edge} strokeWidth="2.5" />
      <text
        x="50"
        y={tag ? 46 : 51}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={num}
        fontWeight="900"
        fill={c.ink}
        style={{ fontFamily: "var(--font-archivo)", fontStretch: "112%" }}
      >
        {place}
      </text>
      {tag && (
        <text
          x="50"
          y="66"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="10"
          fontWeight="800"
          fill={c.ink}
          style={{ fontFamily: "var(--font-archivo)", fontStretch: "125%", letterSpacing: "1px" }}
        >
          {copy.badges.placeSuffix(place)}
        </text>
      )}
    </svg>
  );
}

/**
 * A picture with its badge. The crown wins the corner when someone holds both,
 * and the chip leader's picture also gets a dashed gold ring that turns.
 */
export function BadgedAvatar({
  badge,
  userId,
  avatarAt,
  name,
  color,
  size = 36,
}: {
  badge?: Badge;
  userId: string;
  avatarAt: string | null;
  name: string;
  color?: string | null;
  size?: number;
}) {
  const chip = Math.round(size * 0.78);
  const ring = Math.round(size * 0.22);
  return (
    <span data-tour={badge?.leader ? "crown" : undefined} className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      <Avatar userId={userId} avatarAt={avatarAt} name={name} color={color} size={size} />
      {badge?.leader && (
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          className="cv-b-halo pointer-events-none absolute overflow-visible"
          style={{ left: -ring / 2, top: -ring / 2, width: size + ring, height: size + ring }}
        >
          <circle cx="50" cy="50" r="47" fill="none" stroke="#f6bb2c" strokeWidth="5" strokeDasharray="9 6" />
        </svg>
      )}
      {(badge?.leader || badge?.tier) && (
        <span className="pointer-events-none absolute" style={{ right: -Math.round(size * 0.36), bottom: -Math.round(size * 0.3) }}>
          {badge.leader ? <LeaderChip size={chip} small /> : <StreakChip tier={badge.tier!} n={badge.streak} size={chip} small />}
        </span>
      )}
    </span>
  );
}

/** "12 in a row" in the flame chip's own red, for beside a name. */
export function StreakPill({ badge, className = "" }: { badge?: Badge; className?: string }) {
  if (!badge?.tier) return null;
  const c = FLAME[badge.tier];
  return (
    <span
      data-tour="streak"
      className={`cv-num shrink-0 rounded-full px-1.5 text-[0.625rem] leading-[1.1rem] font-bold whitespace-nowrap uppercase ${className}`}
      style={{ backgroundColor: c.face, color: badge.tier === "warm" ? "#f4ead2" : "#ffffff" }}
    >
      {copy.badges.inRow(badge.streak)}
    </span>
  );
}

/** What the badges mean, for under the standings. */
export function BadgeKey() {
  const t = copy.badges;
  const items: { key: string; chip: React.ReactNode; label: string }[] = [
    { key: "warm", chip: <StreakChip tier="warm" n={3} size={40} small />, label: t.keyWarm },
    { key: "hot", chip: <StreakChip tier="hot" n={5} size={40} small />, label: t.keyHot },
    { key: "fire", chip: <StreakChip tier="fire" n={10} size={40} small />, label: t.keyFire },
    { key: "leader", chip: <LeaderChip size={40} small />, label: t.keyLeader },
  ];
  return (
    <div>
      <h2 className="cv-label">{t.title}</h2>
      <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-4">
        {items.map((i) => (
          <li key={i.key} className="flex items-center gap-1.5 text-[0.8125rem] leading-tight">
            {i.chip}
            <span>{i.label}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-[var(--cv-dim)]">{t.keyNote}</p>
    </div>
  );
}
