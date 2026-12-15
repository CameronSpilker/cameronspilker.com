import { currentUser } from "@/lib/covered/server/auth";
import { readAvatar } from "@/lib/covered/server/store";

/** A profile photo, only for its owner and people in a league with them. */
export async function GET(_req: Request, ctx: { params: Promise<{ userId: string }> }) {
  const { userId } = await ctx.params;
  const viewer = await currentUser();
  if (!viewer || !/^[0-9a-f-]{36}$/.test(userId)) return new Response(null, { status: 404 });
  const avatar = await readAvatar(viewer.id, userId);
  if (!avatar) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(avatar.bytes), {
    headers: {
      "content-type": avatar.type,
      // The URL carries the upload time, so a new photo is a new URL.
      "cache-control": "private, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
    },
  });
}
