"use client";

/**
 * Loading Wowhead's model viewer for WoW Forever into the page, once: jQuery and the
 * small `WH` global it expects, then its script, all from this site (see
 * `src/lib/transmog/model.ts`).
 */

import { VIEWER_BUILD } from "@/lib/transmog/model";

export const CONTENT_PATH = "/transmog/model/modelviewer/classicplus/";

type Win = Window & Record<string, unknown>;

export type ZamViewer = {
  method: (name: string, ...args: unknown[]) => unknown;
  destroy?: () => void;
  /** Its insides, read defensively: Wowhead's script can change. */
  renderer?: {
    actors?: { isLoaded?: () => boolean }[];
    onResize?: (width: number, height: number, aspect: number) => void;
    draw?: (time: number) => void;
  };
};
export type ZamCtor = new (options: unknown) => ZamViewer;

let booting: Promise<ZamCtor> | null = null;

export function loadViewer(): Promise<ZamCtor> {
  booting ??= (async () => {
    const w = window as unknown as Win;
    const $ = (await import("jquery")).default;
    w.jQuery = w.$ = $;
    w.CONTENT_PATH = CONTENT_PATH;
    w.WH ??= {
      debug: () => undefined,
      defaultAnimation: "Stand",
      WebP: { getImageExtension: () => ".webp" },
      Wow: { Item: { INVENTORY_TYPE_ROBE: 20, INVENTORY_TYPE_CHEST: 5, INVENTORY_TYPE_SHOULDERS: 3 } },
    };
    if (!w.ZamModelViewer) {
      await new Promise<void>((done, failed) => {
        const s = document.createElement("script");
        s.src = `/transmog/model/${VIEWER_BUILD}`;
        s.onload = () => done();
        s.onerror = () => failed(new Error("viewer script did not load"));
        document.head.appendChild(s);
      });
    }
    if (!w.ZamModelViewer) throw new Error("viewer script has no ZamModelViewer");
    return w.ZamModelViewer as ZamCtor;
  })();
  booting.catch(() => (booting = null));
  return booting;
}

export function jq(el: Element): unknown {
  return ((window as unknown as Win).jQuery as (el: Element) => unknown)(el);
}

const faces = new Map<number, Promise<{ optionId: number; choiceId: number }[] | null>>();

/** The first face, skin and hair for a model, so the character is not bald and grey. */
export function defaultLook(model: number) {
  let p = faces.get(model);
  if (!p) {
    p = fetch(`${CONTENT_PATH}meta/charactercustomization/${model}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => {
        const opts = (body?.data ?? body)?.Options as { Id: number; Choices?: { Id: number }[] }[] | undefined;
        return opts ? opts.filter((o) => o.Choices?.length).map((o) => ({ optionId: o.Id, choiceId: o.Choices![0].Id })) : null;
      })
      .catch(() => null);
    faces.set(model, p);
  }
  return p;
}
