import { ImageResponse } from "next/og";
import { CLASS_COLORS, QUALITY_COLORS, SLOTS, classById, isRegion, raceById } from "@/lib/transmog/data";
import { readShareFragment } from "@/lib/transmog/outfits";
import { fail, iconImage, itemDetail } from "@/lib/transmog/server/api";
import { whereText } from "@/components/transmog/where";
import { transmog as copy } from "@/content/transmog";

/** The page's colours: near black, dull gold edges, gold headings. */
const BG = "#0b0a08";
const EDGE = "#3a3022";
const GOLD = "#ffd100";
const TEXT = "#ece3cf";
const DIM = "#a59880";

const WIDTH = 1080;
const ROW = 118;
/** About how many characters of the link fit on a line at its size. */
const LINK_CHARS = 62;

/**
 * The outfit as a picture for a phone's photos: every piece's icon, name and
 * where it comes from, with ticks. Drawn from the outfit link each time, so
 * the picture itself is not kept; items and icons come from the same store as
 * the page.
 */
export async function GET(req: Request) {
  const here = new URL(req.url);
  const q = here.searchParams;
  const region = q.get("r") ?? "us";
  const shared = readShareFragment(q.get("o") ?? "");
  if (!shared || !isRegion(region)) return fail("bad_request");

  const rows = SLOTS.filter((s) => shared.pieces[s.key]);
  const details = await Promise.all(rows.map((s) => itemDetail(region, shared.pieces[s.key]!.id).catch(() => null)));
  const icons = await Promise.all(
    details.map(async (d) => {
      const icon = d?.icon ? await iconImage(d.icon) : null;
      return icon ? `data:${icon.type};base64,${Buffer.from(icon.bytes).toString("base64")}` : null;
    }),
  );
  const cls = classById(shared.look.classId);
  const race = raceById(shared.look.raceId);
  // The outfit's own link, printed so a phone's photo app can pick it out.
  const link = `${here.origin}/transmog#${q.get("o")}`;
  const linkLines = Math.ceil(link.length / LINK_CHARS);
  const height = 300 + Math.max(rows.length, 1) * ROW + 120 + 150 + linkLines * 34;

  return new ImageResponse(
    (
      <div style={{ width: WIDTH, height, display: "flex", flexDirection: "column", background: BG, color: TEXT, padding: 64 }}>
        <div style={{ display: "flex", fontSize: 30, color: DIM, letterSpacing: 4 }}>{copy.image.label}</div>
        <div style={{ display: "flex", fontSize: 64, fontWeight: 700, color: GOLD, marginTop: 12 }}>{shared.name || copy.doll.defaultName}</div>
        <div style={{ display: "flex", fontSize: 30, color: DIM, marginTop: 12 }}>
          {[`${copy.doll.level} ${shared.look.level}`, race?.name].filter(Boolean).join(" ")}
          <span style={{ color: (cls && CLASS_COLORS[cls.id]) || TEXT, marginLeft: 10 }}>{cls?.name}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 44 }}>
          {rows.length === 0 ? <div style={{ display: "flex", fontSize: 32 }}>{copy.list.empty}</div> : null}
          {rows.map((s, i) => {
            const d = details[i];
            const done = shared.got.includes(s.key);
            return (
              <div key={s.key} style={{ display: "flex", alignItems: "center", height: ROW, borderTop: `2px solid ${EDGE}` }}>
                <div
                  style={{
                    display: "flex",
                    width: 84,
                    height: 84,
                    borderRadius: 6,
                    border: `4px solid ${(d?.quality && d.quality !== "COMMON" && QUALITY_COLORS[d.quality]) || EDGE}`,
                    background: "#070605",
                    overflow: "hidden",
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {icons[i] ? <img src={icons[i]!} width={76} height={76} alt="" /> : null}
                </div>
                <div style={{ display: "flex", flexDirection: "column", marginLeft: 28, flex: 1 }}>
                  <div style={{ display: "flex", fontSize: 22, color: DIM, letterSpacing: 3 }}>{s.label.toUpperCase()}</div>
                  <div style={{ display: "flex", fontSize: 34, fontWeight: 700, color: done ? DIM : (d?.quality && QUALITY_COLORS[d.quality]) || TEXT }}>
                    {d?.name ?? `#${shared.pieces[s.key]!.id}`}
                  </div>
                  <div style={{ display: "flex", fontSize: 24, color: DIM }}>{d ? whereText(d.source) : ""}</div>
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 52,
                    height: 52,
                    borderRadius: 10,
                    border: `3px solid ${GOLD}`,
                    background: done ? GOLD : "transparent",
                  }}
                >
                  {done ? (
                    <svg width="30" height="30" viewBox="0 0 16 16">
                      <path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke={BG} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: "auto", paddingTop: 36, borderTop: `2px solid ${EDGE}` }}>
          <div style={{ display: "flex", fontSize: 32, fontWeight: 700, color: GOLD }}>{copy.image.open}</div>
          <div style={{ display: "flex", fontSize: 24, color: DIM, marginTop: 8 }}>{copy.image.openMore}</div>
          <div style={{ display: "flex", fontSize: 24, lineHeight: 1.4, color: TEXT, marginTop: 16, wordBreak: "break-all" }}>{link}</div>
        </div>
      </div>
    ),
    { width: WIDTH, height, headers: { "cache-control": "public, s-maxage=3600" } },
  );
}
