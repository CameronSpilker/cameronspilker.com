import { ImageResponse } from "next/og";
import { CLASS_COLORS, QUALITY_COLORS } from "@/lib/transmog/data";
import { transmog as copy } from "@/content/transmog";

/**
 * The picture a messaging app shows for a /transmog link, 1200 by 630: the
 * name and what it does on the left, and on the right the planner's
 * character pane with an example outfit, slots edged in quality colours
 * around the stand-in figure. Drawn with flat shapes in the page's colours,
 * none of Blizzard's art, so it needs no key and no network but the fonts.
 */
export const SHARE_SIZE = { width: 1200, height: 630 };

const BG = "#0b0a08";
const PANEL = "#15120d";
const WELL = "#070605";
const EDGE = "#5b4a2a";
const EDGE_HI = "#b08f4a";
const GOLD = "#ffd100";
const TEXT = "#ece3cf";
const DIM = "#a59880";

const Q = QUALITY_COLORS;
/** The example outfit's slots by quality, in the pane's order: armor left, armor right, weapons. */
const LEFT = [Q.EPIC, Q.RARE, Q.UNCOMMON, Q.EPIC, Q.RARE];
const RIGHT = [Q.RARE, Q.EPIC, Q.EPIC, Q.UNCOMMON, Q.RARE];
const BOTTOM = [Q.LEGENDARY, Q.EPIC, Q.RARE];
const BULLETS = [Q.UNCOMMON, Q.RARE, Q.EPIC];
const WARRIOR = CLASS_COLORS[1];

type Font = { name: string; data: ArrayBuffer; weight: 400; style: "normal" };
let fontCache: Promise<Font[]> | null = null;

/** Marcellus as TTF, as the page sets its headings. A failure falls back to the default font, never to no card. */
function fonts(): Promise<Font[]> {
  fontCache ??= (async () => {
    try {
      const css = await fetch("https://fonts.googleapis.com/css2?family=Marcellus").then((r) => r.text());
      const src = css.match(/src:\s*url\(([^)]+)\)\s*format\('(?:truetype|opentype)'\)/)?.[1];
      if (!src) return [];
      return [{ name: "Marcellus", data: await fetch(src).then((r) => r.arrayBuffer()), weight: 400 as const, style: "normal" as const }];
    } catch {
      return [];
    }
  })();
  return fontCache;
}

/** One slot: a dark well edged in its piece's quality colour, with a faint glint so it reads as filled. */
function Slot({ color, size = 62 }: { color: string; size?: number }) {
  return (
    <div style={{ display: "flex", width: size, height: size, padding: 4, background: WELL, border: `3px solid ${color}`, borderRadius: 6 }}>
      <div style={{ display: "flex", flex: 1, border: `2px solid ${EDGE}`, borderRadius: 3, alignItems: "center", justifyContent: "center" }}>
        <div style={{ display: "flex", width: size * 0.32, height: size * 0.32, background: color, opacity: 0.55, transform: "rotate(45deg)" }} />
      </div>
    </div>
  );
}

function Column({ colors }: { colors: string[] }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {colors.map((c, i) => (
        <Slot key={i} color={c} />
      ))}
    </div>
  );
}

/** The stand-in figure the pane shows for a character built from scratch. */
function Figure() {
  return (
    <svg width={150} height={275} viewBox="0 0 120 220">
      <g fill="none" stroke={EDGE_HI} strokeWidth="2.4" strokeLinejoin="round" opacity="0.75">
        <circle cx="60" cy="26" r="16" />
        <path d="M38 52h44l10 18 6 52-12 2-6-40v48l6 74H72l-8-62h-8l-8 62H34l6-74V84l-6 40-12-2 6-52z" />
      </g>
    </svg>
  );
}

function Pane() {
  const p = copy.share.pane;
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: 470,
        padding: "22px 26px 26px",
        background: PANEL,
        border: `2px solid ${EDGE_HI}`,
        borderRadius: 8,
        boxShadow: `0 0 0 6px ${BG}, 0 0 0 8px ${EDGE}`,
      }}
    >
      <div style={{ display: "flex", fontSize: 34, color: GOLD }}>{p.name}</div>
      <div style={{ display: "flex", fontSize: 22, color: DIM, marginTop: 4 }}>
        {p.level}
        <span style={{ color: WARRIOR, marginLeft: 8 }}>{p.cls}</span>
      </div>
      <div style={{ display: "flex", height: 2, background: EDGE, margin: "16px 0 18px" }} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Column colors={LEFT} />
        <Figure />
        <Column colors={RIGHT} />
      </div>
      <div style={{ display: "flex", justifyContent: "center", gap: 14, marginTop: 18 }}>
        {BOTTOM.map((c, i) => (
          <Slot key={i} color={c} />
        ))}
      </div>
    </div>
  );
}

/** The whole card. */
export async function shareCard() {
  const t = copy.share;
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          width: "100%",
          height: "100%",
          background: BG,
          padding: 18,
          fontFamily: "Marcellus",
        }}
      >
        <div
          style={{
            display: "flex",
            flex: 1,
            border: `2px solid ${EDGE}`,
            padding: "0 50px 0 56px",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", width: 560 }}>
            <div style={{ display: "flex", fontSize: 24, color: DIM, letterSpacing: 6 }}>{t.kicker}</div>
            <div style={{ display: "flex", fontSize: 80, lineHeight: 1, color: GOLD, marginTop: 14 }}>{copy.title}</div>
            <div style={{ display: "flex", fontSize: 40, lineHeight: 1.15, color: TEXT, marginTop: 24 }}>{t.headline}</div>
            <div style={{ display: "flex", flexDirection: "column", marginTop: 30 }}>
              {t.highlights.map((line, i) => (
                <div key={line} style={{ display: "flex", alignItems: "center", marginTop: i === 0 ? 0 : 14 }}>
                  <div style={{ display: "flex", width: 16, height: 16, background: BULLETS[i], transform: "rotate(45deg)" }} />
                  <div style={{ display: "flex", marginLeft: 20, fontSize: 28, color: TEXT }}>{line}</div>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", fontSize: 22, color: DIM, marginTop: 36, letterSpacing: 1 }}>{t.url}</div>
          </div>
          <Pane />
        </div>
      </div>
    ),
    { ...SHARE_SIZE, fonts: await fonts() },
  );
}
