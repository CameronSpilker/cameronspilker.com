// TEMPORARY: reads Forever's static game data to plan the redesign. Removed before merge.
import { probe } from "@/lib/transmog/server/api";
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  if (q.get("w") === "1") {
    const res = await fetch("https://www.wowhead.com/classic/dressing-room", { headers: { "user-agent": "Mozilla/5.0" } });
    return Response.json({ status: res.status, headers: Object.fromEntries(res.headers) });
  }
  const path = q.get("p") ?? "";
  if (!/^\/data\/wow\/[a-z0-9/_-]+$/.test(path)) return new Response("bad", { status: 400 });
  q.delete("p");
  try {
    return Response.json(await probe(path, q));
  } catch (e) {
    return new Response(String(e), { status: 502 });
  }
}
