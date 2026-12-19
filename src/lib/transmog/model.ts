/**
 * The in-page 3D preview. It runs Wowhead's model viewer, whose files live on
 * Wowhead's file host. That host does not let other sites' pages read them, so
 * `/transmog/model/...` passes Classic's viewer files through from this site,
 * and the CDN keeps each one. Cameron chose that for a personal project, knowing
 * the files are Wowhead's. Pure, so it is tested.
 */

export const MODEL_HOST = "https://wow.zamimg.com";

/**
 * Wowhead's current Classic viewer build. The plain `classic/viewer/viewer.min.js`
 * is an old build whose model files are gone. If models stop loading after a
 * Wowhead update, read the new build path off Wowhead's Classic dressing room
 * (the viewer.min.js it loads) and change it here.
 */
export const VIEWER_BUILD = "modelviewer/classic/deployment/viewer/35ee72d/viewer.min.js";

/** Only the Classic viewer and its game data, and nothing else on that host. */
const MODEL_PATH = /^modelviewer\/classic\/[a-z0-9_\-/.]{1,200}$/i;

/** The path to fetch on Wowhead's host, or null when it is not a viewer file. */
export function modelPath(segments: readonly string[]): string | null {
  const path = segments.join("/");
  if (!MODEL_PATH.test(path)) return null;
  if (segments.some((s) => s === "" || s === "." || s === "..")) return null;
  return path;
}

/** The viewer's own code changes now and then; its game data does not. */
export function modelCache(path: string): string {
  return /\.(js|css)$/i.test(path)
    ? "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800"
    : "public, max-age=604800, s-maxage=31536000, immutable";
}

/** `item_display_info_id` from Blizzard's `/data/wow/item-appearance/{id}`: what the viewer draws. */
export function readDisplay(body: unknown): number | null {
  if (!body || typeof body !== "object") return null;
  const id = (body as Record<string, unknown>).item_display_info_id;
  return typeof id === "number" && Number.isInteger(id) && id > 0 ? id : null;
}
