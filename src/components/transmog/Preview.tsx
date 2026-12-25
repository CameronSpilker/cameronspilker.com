"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { SLOTS, type Region } from "@/lib/transmog/data";
import { isHidden, maleModel, viewerSlot } from "@/lib/transmog/model";
import type { Pieces } from "@/lib/transmog/outfits";
import { transmog as copy } from "@/content/transmog";
import { api } from "./client";
import { CONTENT_PATH, defaultLook, jq, loadViewer, type ZamViewer } from "./viewer";

type State = "loading" | "ready" | "failed";

/** The outfit as viewer slots: slot number to display id. */
async function itemsFor(region: Region, pieces: Pieces): Promise<{ items: Map<number, number>; missing: number }> {
  const worn = SLOTS.filter((s) => pieces[s.key]);
  const found = await api.models(region, worn.map((s) => pieces[s.key]!.id));
  const items = new Map<number, number>();
  let missing = 0;
  for (const s of worn) {
    const m = found[pieces[s.key]!.id];
    const slot = viewerSlot(s.key, m?.type);
    if (m?.display && slot) items.set(slot, m.display);
    else if (!isHidden(pieces[s.key]!)) missing++;
  }
  return { items, missing };
}

/**
 * Where the 3D view is shown. There is one view, drawn into `host`, and each
 * place that shows it takes the element in while it is on screen. Moving the
 * element keeps the model, which is a download of about 14 MB, so opening a
 * slot never loads the character again.
 */
export function Stage({ host, className = "absolute inset-0" }: { host: HTMLElement | null; className?: string }) {
  const place = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = place.current;
    if (!el || !host) return;
    el.appendChild(host);
    return () => {
      if (host.parentElement === el) el.removeChild(host);
    };
  }, [host]);
  return <div ref={place} className={className} />;
}

/** True once the model itself is in, or when the viewer has no way to say. */
const drawn = (v: ZamViewer) => {
  const actors = v.renderer?.actors;
  if (!actors) return true;
  return Boolean(actors[0] && (actors[0].isLoaded?.() ?? true));
};

/**
 * The outfit in 3D, on the male model of the character's race, drawn by
 * Wowhead's Classic viewer. A change of piece swaps that slot on the model
 * already drawn rather than starting again. Drag to turn it. The picture or
 * outline (`fallback`) shows until the model has really arrived.
 */
export function Preview({
  region,
  raceId,
  pieces,
  fallback,
}: {
  region: Region;
  raceId: number;
  pieces: Pieces;
  fallback?: React.ReactNode;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const viewer = useRef<{ v: ZamViewer; race: number; items: Map<number, number> } | null>(null);
  const turn = useRef(0);
  const [state, setState] = useState<State>("loading");
  const [missing, setMissing] = useState(0);
  const key = SLOTS.map((s) => pieces[s.key]?.id ?? 0).join(".");

  useEffect(() => {
    const mine = ++turn.current;
    const current = () => mine === turn.current;
    (async () => {
      try {
        const [Zam, outfit] = await Promise.all([loadViewer(), itemsFor(region, pieces)]);
        if (!current() || !box.current) return;
        setMissing(outfit.missing);

        const live = viewer.current;
        if (live && live.race === raceId) {
          // Swap only what changed.
          for (const [slot, display] of live.items) {
            if (outfit.items.get(slot) !== display) live.v.method("clearSlots", String(slot));
          }
          const add = [...outfit.items].filter(([slot, display]) => live.items.get(slot) !== display);
          // The viewer takes its arguments as one list: setItems gets a single list of pieces.
          if (add.length) live.v.method("setItems", [add.map(([slot, display]) => ({ slot, display, visual: 0 }))]);
          live.items = outfit.items;
          return;
        }

        live?.v.destroy?.();
        viewer.current = null;
        box.current.innerHTML = "";
        setState("loading");
        const model = maleModel(raceId);
        const options = await defaultLook(model);
        if (!current() || !box.current) return;
        const { width, height } = frame.current!.getBoundingClientRect();
        const v = await new Zam({
          type: 2,
          contentPath: CONTENT_PATH,
          container: jq(box.current),
          aspect: height ? width / height : 1,
          hd: false,
          dataEnv: "classic",
          env: "classic",
          gameDataEnv: "classic",
          models: { id: model, type: 16 },
          items: [...outfit.items],
          ...(options ? { charCustomization: { options } } : {}),
        });
        if (!current()) {
          v.destroy?.();
          return;
        }
        viewer.current = { v, race: raceId, items: outfit.items };
        // Nothing is drawn while the view is off the page (the punch list, say).
        const r = v.renderer;
        const draw = r?.draw?.bind(r);
        if (r && draw) r.draw = (time) => (frame.current?.isConnected || !drawn(v) ? draw(time) : undefined);
      } catch {
        // A piece that would not load leaves the model as it was.
        if (current() && !viewer.current) setState("failed");
      }
    })();
    // `key` stands for the pieces: only a change of item matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [region, raceId, key]);

  // The viewer says it is made long before the model has downloaded, so ask it.
  useEffect(() => {
    if (state !== "loading") return;
    const timer = setInterval(() => {
      const v = viewer.current?.v;
      if (v && drawn(v)) setState("ready");
    }, 150);
    return () => clearInterval(timer);
  }, [state]);

  // The view moves between places of different sizes and keeps its model.
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const watch = new ResizeObserver(() => {
      const { width, height } = el.getBoundingClientRect();
      if (width && height) viewer.current?.v.renderer?.onResize?.(Math.round(width), Math.round(height), width / height);
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  useEffect(
    () => () => {
      viewer.current?.v.destroy?.();
      viewer.current = null;
    },
    [],
  );

  return (
    <div ref={frame} className="absolute inset-0">
      <div ref={box} className={`absolute inset-0 touch-none ${state === "ready" ? "" : "invisible"}`} />
      {state === "ready" ? null : fallback}
      <p className="tm-serif pointer-events-none absolute inset-x-2 bottom-1.5 text-center text-[10px] tracking-wider text-[var(--tm-dim)] uppercase [text-shadow:0_1px_2px_#000]">
        {state === "loading" ? copy.preview.loading : state === "failed" ? copy.preview.failed : missing ? copy.preview.missing(missing) : copy.preview.hint}
      </p>
    </div>
  );
}
