// TEMPORARY: reads Forever's static game data to plan the redesign. Removed before merge.
import { probe } from "@/lib/transmog/server/api";
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const path = q.get("p") ?? "";
  if (!/^\/data\/wow\/[a-z0-9/_-]+$/.test(path)) return new Response("bad", { status: 400 });
  q.delete("p");
  try {
    return Response.json(await probe(path, q));
  } catch (e) {
    return new Response(String(e), { status: 502 });
  }
}
