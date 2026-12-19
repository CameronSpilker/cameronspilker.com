import { ImageResponse } from "next/og";
import { SLOTS, classById, isRegion, raceById } from "@/lib/transmog/data";
import { readShareFragment } from "@/lib/transmog/outfits";
import { qrDataUrl } from "@/lib/transmog/qr";
import { fail, iconImage, itemDetail } from "@/lib/transmog/server/api";
import { whereText } from "@/components/transmog/where";
import { transmog as copy } from "@/content/transmog";

const QUALITY: Record<string, string> = {
  COMMON: "#b8b8b8",
  UNCOMMON: "#1eff00",
  RARE: "#0070dd",
  EPIC: "#a335ee",
  LEGENDARY: "#ff8000",
};

const WIDTH = 1080;
const ROW = 118;
const QR = 220;
const QR_BLOCK = QR + 64;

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
  // The outfit's own link: it opens the planner, where the 3D view is a tap away.
  const qr = qrDataUrl(`${here.origin}/transmog#${q.get("o")}`);
  const height = 300 + Math.max(rows.length, 1) * ROW + 120 + QR_BLOCK;

  return new ImageResponse(
    (
      <div style={{ width: WIDTH, height, display: "flex", flexDirection: "column", background: "#0b1828", color: "#eaf4fb", padding: 64 }}>
        <div style={{ display: "flex", fontSize: 30, color: "#5cc8f0", letterSpacing: 4 }}>{copy.image.label}</div>
        <div style={{ display: "flex", fontSize: 64, fontWeight: 700, marginTop: 12 }}>{shared.name || copy.builder.defaultName}</div>
        <div style={{ display: "flex", fontSize: 30, color: "#9db3c6", marginTop: 12 }}>
          {[`${copy.builder.level} ${shared.look.level}`, race?.name, cls?.name].filter(Boolean).join(" · ")}
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 44 }}>
          {rows.length === 0 ? <div style={{ display: "flex", fontSize: 32 }}>{copy.list.empty}</div> : null}
          {rows.map((s, i) => {
            const d = details[i];
            const done = shared.got.includes(s.key);
            return (
              <div key={s.key} style={{ display: "flex", alignItems: "center", height: ROW, borderTop: "2px solid #1e3148" }}>
                <div
                  style={{
                    display: "flex",
                    width: 84,
                    height: 84,
                    borderRadius: 14,
                    border: `4px solid ${(d?.quality && QUALITY[d.quality]) || "#1e3148"}`,
                    background: "#122236",
                    overflow: "hidden",
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {icons[i] ? <img src={icons[i]!} width={76} height={76} alt="" /> : null}
                </div>
                <div style={{ display: "flex", flexDirection: "column", marginLeft: 28, flex: 1 }}>
                  <div style={{ display: "flex", fontSize: 22, color: "#9db3c6", letterSpacing: 3 }}>{s.label.toUpperCase()}</div>
                  <div style={{ display: "flex", fontSize: 34, fontWeight: 700, color: done ? "#9db3c6" : "#eaf4fb" }}>
                    {d?.name ?? `#${shared.pieces[s.key]!.id}`}
                  </div>
                  <div style={{ display: "flex", fontSize: 24, color: "#9db3c6" }}>{d ? whereText(d.source) : ""}</div>
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 52,
                    height: 52,
                    borderRadius: 10,
                    border: "3px solid #5cc8f0",
                    background: done ? "#5cc8f0" : "transparent",
                  }}
                >
                  {done ? (
                    <svg width="30" height="30" viewBox="0 0 16 16">
                      <path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="#06101c" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", alignItems: "center", marginTop: "auto", paddingTop: 40, borderTop: "2px solid #1e3148" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} width={QR} height={QR} alt="" style={{ borderRadius: 12 }} />
          <div style={{ display: "flex", flexDirection: "column", marginLeft: 36, flex: 1 }}>
            <div style={{ display: "flex", fontSize: 36, fontWeight: 700 }}>{copy.image.scan}</div>
            <div style={{ display: "flex", fontSize: 26, color: "#9db3c6", marginTop: 10 }}>{copy.image.scanMore}</div>
            <div style={{ display: "flex", fontSize: 24, color: "#5cc8f0", marginTop: 22 }}>{copy.image.footer}</div>
          </div>
        </div>
      </div>
    ),
    { width: WIDTH, height, headers: { "cache-control": "public, s-maxage=3600" } },
  );
}
