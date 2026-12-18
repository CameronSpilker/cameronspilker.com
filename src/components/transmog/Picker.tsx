"use client";

import { useEffect, useState } from "react";
import { SLOTS, type Region, type SlotKey } from "@/lib/transmog/data";
import type { Piece } from "@/lib/transmog/outfits";
import { transmog as copy } from "@/content/transmog";
import { api, type Found } from "./client";
import { ItemIcon } from "./ItemIcon";

/**
 * Choosing a piece for one slot. A bottom sheet on a phone, a panel in the
 * middle on a wide screen. Results come from Blizzard's item search, already
 * narrowed to what this class can wear at this level.
 */
export function Picker({
  region,
  slot,
  classId,
  level,
  chosen,
  onPick,
  onClose,
}: {
  region: Region;
  slot: SlotKey;
  classId: number;
  level: number;
  chosen?: number;
  onPick: (piece: Piece) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<Found[]>([]);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const label = SLOTS.find((s) => s.key === slot)?.label ?? "";

  // Wait for a pause in typing before asking.
  useEffect(() => {
    const t = setTimeout(() => setQuery(text.trim()), 350);
    return () => clearTimeout(t);
  }, [text]);

  useEffect(() => {
    let live = true;
    api
      .search(region, slot, classId, level, query, page)
      .then((r) => {
        if (!live) return;
        setItems((prev) => (page === 1 ? r.items : [...prev, ...r.items.filter((i) => !prev.some((p) => p.id === i.id))]));
        setMore(r.more);
        setState("ready");
      })
      .catch(() => live && setState("error"));
    return () => {
      live = false;
    };
  }, [region, slot, classId, level, query, page]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={label}>
      <button aria-label={copy.picker.close} className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative flex max-h-[88dvh] w-full max-w-lg flex-col rounded-t-[28px] border border-line bg-surface shadow-2xl sm:rounded-[28px]">
        <div className="flex items-center justify-between gap-3 px-5 pt-5">
          <h2 className="text-xl font-bold text-bright">{copy.picker.title(label)}</h2>
          <button
            onClick={onClose}
            aria-label={copy.picker.close}
            className="grid h-9 w-9 place-items-center rounded-full border border-line text-bright hover:border-accent"
          >
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="px-5 pt-3 pb-2">
          <input
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setPage(1);
              setState("loading");
            }}
            placeholder={copy.picker.search}
            className="w-full rounded-xl border border-line bg-ink px-3 py-2.5 text-base text-bright outline-none focus:border-accent"
            enterKeyHint="search"
          />
        </div>

        <ul className="min-h-40 flex-1 overflow-y-auto px-3 pb-4">
          {items.map((item) => (
            <li key={item.id}>
              <button
                onClick={() => onPick({ id: item.id, name: item.name, icon: item.icon })}
                className={`flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-raised ${
                  item.id === chosen ? "bg-raised" : ""
                }`}
              >
                <ItemIcon src={item.icon} quality={item.quality} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-bright">{item.name}</span>
                  <span className="block text-xs">
                    {[item.kind, copy.picker.level(item.requiredLevel)].filter(Boolean).join(" · ")}
                  </span>
                </span>
                {item.id === chosen ? <span className="font-mono text-xs text-accent uppercase">{copy.picker.current}</span> : null}
              </button>
            </li>
          ))}
          {state === "loading" ? <li className="px-2 py-4 text-sm">{copy.picker.loading}</li> : null}
          {state === "ready" && items.length === 0 ? <li className="px-2 py-4 text-sm">{copy.picker.none}</li> : null}
          {state === "error" ? <li className="px-2 py-4 text-sm font-semibold text-bright">{copy.start.errors.other}</li> : null}
          {state === "ready" && more ? (
            <li className="px-2 pt-2">
              <button
                onClick={() => {
                  setState("loading");
                  setPage((p) => p + 1);
                }}
                className="w-full rounded-full border border-line px-4 py-2.5 text-sm font-semibold text-bright hover:border-accent"
              >
                {copy.picker.more}
              </button>
            </li>
          ) : null}
        </ul>
      </div>
    </div>
  );
}
