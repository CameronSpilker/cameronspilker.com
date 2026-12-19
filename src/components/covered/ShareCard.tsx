import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { covered as copy } from "@/content/covered";

/**
 * The picture a messaging app shows for a Covered link, 1200 by 630: the
 * chip mark and the wordmark (ED in gold) on the felt, a line and three
 * highlights under them, and a winning
 * ticket stub with real team logos and chips on its corner. Every Covered link
 * gets this one card: it says what Covered is, never whose league it is.
 *
 * Drawn with next/og, which takes flat SVG and flexbox and nothing else, so
 * this repeats the chip and ticket shapes rather than importing the page's
 * components.
 */
export const SHARE_SIZE = { width: 1200, height: 630 };

const FELT = "#0f3a2c";
const CREAM = "#f7f0dd";
const DIM = "#a9c3b6";
const INK = "#1d1a14";
const GOLD = "#dfa62f";
/** The wordmark's ED, the same gold as on the site. */
const WORD_GOLD = "#e8b84a";
const WIN = "#1f9d55";

type Font = { name: string; data: ArrayBuffer; weight: 600 | 900; style: "normal" };
let fontCache: Promise<Font[]> | null = null;

/** Archivo and IBM Plex Mono as TTF, as the app uses them. A failure falls back to the default font, never to no card. */
function fonts(): Promise<Font[]> {
  fontCache ??= Promise.all(
    [
      { name: "Archivo", family: "Archivo", weight: 900 as const },
      { name: "Plex", family: "IBM+Plex+Mono", weight: 600 as const },
    ].map(async ({ name, family, weight }): Promise<Font | null> => {
      try {
        const css = await fetch(`https://fonts.googleapis.com/css2?family=${family}:wght@${weight}`).then((r) => r.text());
        const src = css.match(/src:\s*url\(([^)]+)\)\s*format\('(?:truetype|opentype)'\)/)?.[1];
        if (!src) return null;
        return { name, data: await fetch(src).then((r) => r.arrayBuffer()), weight, style: "normal" };
      } catch {
        return null;
      }
    }),
  ).then((list) => list.filter((f): f is Font => f !== null));
  return fontCache;
}

/** A team logo from this site's own copies, as a data URI. Missing or unreadable, the ticket shows the abbreviation alone. */
async function logo(file: string): Promise<string | null> {
  try {
    const bytes = await readFile(join(process.cwd(), "public", "covered", "logos", file));
    return `data:image/png;base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}

function Mark({ size }: { size: number }) {
  return (
    <svg width={size} height={size * 1.06} viewBox="0 0 32 34">
      <circle cx="16" cy="18" r="15" fill="#94690f" />
      <circle cx="16" cy="16" r="15" fill={GOLD} />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <rect key={a} x="14.4" y="1" width="3.2" height="4.4" rx="0.8" fill="#fff4d6" transform={`rotate(${a} 16 16)`} />
      ))}
      <circle cx="16" cy="16" r="10" fill="none" stroke="#fff4d6" strokeWidth="1.2" strokeDasharray="2.6 1.8" />
      <path d="M11 16.4l3.3 3.3L21.2 12.6" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** One chip from above, as the app draws them: face, edge underneath, rim inserts, a dashed ring. */
function TopChip({ size, face, edge, insert = "#f4ead2" }: { size: number; face: string; edge: string; insert?: string }) {
  return (
    <svg width={size} height={size * 1.07} viewBox="0 0 100 107">
      <circle cx="50" cy="56" r="46" fill={edge} />
      <circle cx="50" cy="50" r="46" fill={face} />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <rect key={a} x="44" y="4" width="12" height="14" rx="2" fill={insert} transform={`rotate(${a + 22.5} 50 50)`} />
      ))}
      <circle cx="50" cy="50" r="31" fill="none" stroke={insert} strokeWidth="2.5" strokeDasharray="5 3.5" />
    </svg>
  );
}

/** The wordmark's O: the 50 chip, drawn as the site's ChipO draws it. */
function ChipO({ size }: { size: number }) {
  const face = "#c8243a";
  const edge = "#841324";
  const insert = "#f4ead2";
  return (
    <svg width={size * 0.943} height={size} viewBox="0 0 100 106">
      <circle cx="50" cy="56" r="48" fill={edge} />
      <circle cx="50" cy="50" r="48" fill={face} />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <rect key={a} x="44.5" y="2" width="11" height="15" rx="1.5" fill={insert} transform={`rotate(${a + 22.5} 50 50)`} />
      ))}
      <circle cx="50" cy="50" r="33" fill="none" stroke={insert} strokeWidth="2.2" strokeDasharray="5 3.2" />
      <circle cx="50" cy="50" r="27" fill={edge} />
      <circle cx="50" cy="50" r="24" fill={face} />
    </svg>
  );
}

/** Chip colours for the highlight bullets: 25 blue, 50 red, 250 purple, as on the table. */
const BULLETS = [
  { face: "#1f5fbf", edge: "#113c80" },
  { face: "#c8243a", edge: "#841324" },
  { face: "#6d3bb0", edge: "#45227a" },
];

function Ticket({ logos }: { logos: { away: string | null; home: string | null } }) {
  const t = copy.share.ticket;
  return (
    <div style={{ display: "flex", flexDirection: "column", width: 380, background: CREAM, borderRadius: 22, overflow: "hidden", transform: "rotate(-4deg)", boxShadow: "0 14px 0 #0a2a20" }}>
      <div style={{ display: "flex", height: 132 }}>
        {[
          { abbr: t.away, color: "#154733", src: logos.away },
          { abbr: t.home, color: "#ba0c2f", src: logos.home },
        ].map((team) => (
          <div key={team.abbr} style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", background: team.color }}>
            {team.src ? (
              <div style={{ display: "flex", width: 98, height: 98, borderRadius: 999, background: "#ffffff", alignItems: "center", justifyContent: "center" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={team.src} width={72} height={72} alt="" />
              </div>
            ) : (
              <div style={{ display: "flex", color: "#ffffff", fontFamily: "Archivo", fontSize: 54 }}>{team.abbr}</div>
            )}
          </div>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", padding: "26px 30px 30px" }}>
        <div style={{ display: "flex", fontFamily: "Plex", fontSize: 22, color: "#6b6250", letterSpacing: 2 }}>{t.pick.toUpperCase()}</div>
        <div style={{ display: "flex", alignItems: "center", marginTop: 8, fontFamily: "Archivo", fontSize: 46, color: INK }}>
          {t.home} {t.line}
        </div>
        <div style={{ display: "flex", height: 0, borderTop: "3px dashed #c9bfa3", margin: "22px 0" }} />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end" }}>
          <div style={{ display: "flex", marginRight: 18, background: WIN, color: "#ffffff", fontFamily: "Plex", fontSize: 24, padding: "6px 16px", borderRadius: 999 }}>
            {t.won.toUpperCase()}
          </div>
          <div style={{ display: "flex", fontFamily: "Archivo", fontSize: 56, color: WIN }}>{t.paid}</div>
        </div>
      </div>
    </div>
  );
}

/** The whole card. */
export async function shareCard() {
  const t = copy.share;
  const [away, home] = await Promise.all([logo("2483.png"), logo("194.png")]);
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: FELT, padding: "0 70px", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", width: 600 }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <Mark size={84} />
            <div style={{ display: "flex", alignItems: "center", marginLeft: 22, fontFamily: "Archivo", fontSize: 88, color: CREAM, letterSpacing: -2 }}>
              <span>C</span>
              <div style={{ display: "flex", margin: "6px 4px 0" }}>
                <ChipO size={74} />
              </div>
              <span>VER</span>
              <span style={{ color: WORD_GOLD }}>ED</span>
            </div>
          </div>
          <div style={{ display: "flex", marginTop: 30, fontFamily: "Archivo", fontSize: 50, lineHeight: 1.1, color: CREAM }}>{t.headline}</div>
          <div style={{ display: "flex", flexDirection: "column", marginTop: 28 }}>
            {t.highlights.map((line, i) => (
              <div key={line} style={{ display: "flex", alignItems: "center", marginTop: i === 0 ? 0 : 14 }}>
                <TopChip size={34} face={BULLETS[i].face} edge={BULLETS[i].edge} />
                <div style={{ display: "flex", marginLeft: 16, fontFamily: "Plex", fontSize: 28, color: CREAM }}>{line}</div>
              </div>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", position: "relative", width: 440, height: 470, alignItems: "center", justifyContent: "center" }}>
          <Ticket logos={{ away, home }} />
          <div style={{ display: "flex", position: "absolute", right: -40, bottom: -44 }}>
            <TopChip size={92} face="#6d3bb0" edge="#45227a" />
          </div>
          <div style={{ display: "flex", position: "absolute", right: 38, bottom: -62 }}>
            <TopChip size={72} face="#c8243a" edge="#841324" />
          </div>
        </div>
      </div>
    ),
    { ...SHARE_SIZE, fonts: await fonts() },
  );
}
