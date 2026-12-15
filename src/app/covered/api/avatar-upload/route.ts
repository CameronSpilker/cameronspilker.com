import { currentUser } from "@/lib/covered/server/auth";
import { saveAvatar } from "@/lib/covered/server/store";

const TYPES = ["image/jpeg", "image/webp", "image/png"];
const MAX_BYTES = 200_000;

/**
 * Takes the 256 pixel square the profile page already drew in the browser.
 * The bytes are checked against the type they claim, so nothing but an image
 * is ever stored or served back.
 */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "signin" }, { status: 401 });
  const type = req.headers.get("content-type") ?? "";
  if (!TYPES.includes(type)) return Response.json({ error: "type" }, { status: 415 });
  const bytes = Buffer.from(await req.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_BYTES) return Response.json({ error: "size" }, { status: 413 });
  if (!looksLike(bytes, type)) return Response.json({ error: "type" }, { status: 415 });
  await saveAvatar(user.id, bytes, type);
  return Response.json({ ok: true });
}

function looksLike(b: Buffer, type: string): boolean {
  if (type === "image/jpeg") return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (type === "image/png") return b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (type === "image/webp") return b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP";
  return false;
}
