"use client";

import { useEffect, useRef, useState } from "react";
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
 * The outfit in 3D, on the male model of the character's race, drawn by
 * Wowhead's Classic viewer. A change of piece swaps that slot on the model
 * already drawn rather than starting again. Drag to turn it.
 */
export function Preview({
  region,
  raceId,
  pieces,
  fallback,
  labelClass = "bottom-1.5",
}: {
  region: Region;
  raceId: number;
  pieces: Pieces;
  fallback?: React.ReactNode;
  /** Where the status line sits, clear of anything laid over the view. */
  labelClass?: string;
}) {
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
          setState("ready");
          return;
        }

        live?.v.destroy?.();
        viewer.current = null;
        box.current.innerHTML = "";
        const model = maleModel(raceId);
        const options = await defaultLook(model);
        if (!current() || !box.current) return;
        const { width, height } = box.current.getBoundingClientRect();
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
        setState("ready");
      } catch {
        if (current()) setState("failed");
      }
    })();
    // `key` stands for the pieces: only a change of item matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [region, raceId, key]);

  useEffect(
    () => () => {
      viewer.current?.v.destroy?.();
      viewer.current = null;
    },
    [],
  );

  return (
    <div className="absolute inset-0">
      <div ref={box} className={`absolute inset-0 touch-none ${state === "failed" ? "hidden" : ""}`} />
      {state === "failed" ? fallback : null}
      <p className={`tm-serif pointer-events-none absolute inset-x-0 ${labelClass} text-center text-[10px] tracking-wider text-[var(--tm-dim)] uppercase [text-shadow:0_1px_2px_#000]`}>
        {state === "loading" ? copy.preview.loading : state === "failed" ? copy.preview.failed : missing ? copy.preview.missing(missing) : copy.preview.hint}
      </p>
    </div>
  );
}
