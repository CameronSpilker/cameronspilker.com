"use client";

/**
 * TEMPORARY: a test bench for the 3D preview, to see whether Wowhead's Classic
 * viewer runs through this site's pass through before building it into the
 * planner. Removed once the real preview lands.
 */

import { useEffect, useRef, useState } from "react";
import { VIEWER_BUILD } from "@/lib/transmog/model";

const BASE = "/transmog/model/modelviewer/classic/";

type Win = Window & Record<string, unknown>;

let booting: Promise<unknown> | null = null;

/** jQuery, the small `WH` stub the viewer expects, then Wowhead's viewer script. */
function boot(): Promise<unknown> {
  booting ??= (async () => {
    const w = window as unknown as Win;
    const $ = (await import("jquery")).default;
    w.jQuery = w.$ = $;
    w.CONTENT_PATH = BASE;
    if (!w.WH) {
      w.WH = {
        debug: () => undefined,
        defaultAnimation: "Stand",
        WebP: { getImageExtension: () => ".webp" },
        Wow: { Item: { INVENTORY_TYPE_ROBE: 20, INVENTORY_TYPE_CHEST: 5, INVENTORY_TYPE_SHOULDERS: 3 } },
      };
    }
    await new Promise<void>((done, failed) => {
      const s = document.createElement("script");
      s.src = `/transmog/model/${VIEWER_BUILD}`;
      s.onload = () => done();
      s.onerror = () => failed(new Error("viewer.min.js did not load"));
      document.head.appendChild(s);
    });
    if (!w.ZamModelViewer) throw new Error("viewer loaded but ZamModelViewer is missing");
    return w.ZamModelViewer;
  })();
  booting.catch(() => (booting = null));
  return booting;
}

const RACES: [number, string][] = [
  [1, "Human"],
  [2, "Orc"],
  [3, "Dwarf"],
  [4, "Night Elf"],
  [5, "Undead"],
  [6, "Tauren"],
  [7, "Gnome"],
  [8, "Troll"],
];

/** Wowhead's viewer slots. */
const SLOTS: [number, string][] = [
  [1, "Head"],
  [3, "Shoulders"],
  [5, "Chest"],
  [20, "Robe"],
  [6, "Waist"],
  [7, "Legs"],
  [8, "Feet"],
  [9, "Wrists"],
  [10, "Hands"],
  [15, "Back"],
  [21, "Main hand"],
  [22, "Off hand"],
];

export function ModelTest() {
  const box = useRef<HTMLDivElement>(null);
  const viewer = useRef<{ destroy?: () => void } | null>(null);
  const [appearance, setAppearance] = useState("66289");
  const [display, setDisplay] = useState("");
  const [race, setRace] = useState(1);
  const [gender, setGender] = useState(0);
  const [slot, setSlot] = useState(1);
  const [mode, setMode] = useState<"character" | "item">("character");
  const [itemType, setItemType] = useState(2);
  const [custom, setCustom] = useState(true);
  const [log, setLog] = useState<string[]>([]);
  const say = (line: string) => setLog((l) => [...l, `${new Date().toISOString().slice(11, 19)} ${line}`]);

  useEffect(() => {
    const onError = (e: ErrorEvent) => say(`error: ${e.message}`);
    const onReject = (e: PromiseRejectionEvent) => say(`rejected: ${String(e.reason?.message ?? e.reason)}`);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onReject);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onReject);
    };
  }, []);

  async function show() {
    setLog([]);
    try {
      const t0 = performance.now();
      const Zam = (await boot()) as new (o: unknown) => { destroy?: () => void };
      say(`viewer script ready in ${Math.round(performance.now() - t0)} ms`);

      let id = Number(display);
      if (!id) {
        const res = await fetch(`/transmog/api/display?region=us&appearance=${Number(appearance)}`);
        const body = await res.json();
        if (!res.ok) throw new Error(`display lookup ${res.status} ${JSON.stringify(body)}`);
        id = body.display;
        say(`appearance ${appearance} draws display ${id}`);
      }

      const raceGender = race * 2 - 1 + gender;
      const env = { dataEnv: "classic", env: "classic", gameDataEnv: "classic", hd: false };
      let models: Record<string, unknown>;
      if (mode === "item") {
        models = { models: { id, type: itemType } };
      } else {
        models = { models: { id: raceGender, type: 16 }, items: [[slot, id]] };
        if (custom) {
          const res = await fetch(`${BASE}meta/charactercustomization/${raceGender}.json`);
          say(`customization ${raceGender}: ${res.status}`);
          if (res.ok) {
            const body = await res.json();
            const opts = (body.data ?? body).Options as { Id: number; Choices: { Id: number }[] }[] | undefined;
            if (opts) models.charCustomization = { options: opts.filter((o) => o.Choices?.length).map((o) => ({ optionId: o.Id, choiceId: o.Choices[0].Id })) };
          }
        }
      }

      viewer.current?.destroy?.();
      const $ = (window as unknown as Win).jQuery as (el: unknown) => unknown;
      if (box.current) box.current.innerHTML = "";
      const opts = { type: 2, contentPath: BASE, container: $(box.current), aspect: 1, ...env, ...models };
      say(`new ZamModelViewer(${JSON.stringify({ ...opts, container: "#box" })})`);
      viewer.current = await new Zam(opts);
      say("viewer made; watch the box");
    } catch (e) {
      say(`failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  const field = "rounded border border-[#3a3022] bg-black px-2 py-1 text-sm";
  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <div className="grid content-start gap-2 text-sm">
        <label className="grid gap-1">
          Appearance id
          <input className={field} value={appearance} onChange={(e) => setAppearance(e.target.value)} />
        </label>
        <label className="grid gap-1">
          Or display id (skips the lookup)
          <input className={field} value={display} onChange={(e) => setDisplay(e.target.value)} />
        </label>
        <label className="grid gap-1">
          Mode
          <select className={field} value={mode} onChange={(e) => setMode(e.target.value as "character" | "item")}>
            <option value="character">On a character</option>
            <option value="item">Item alone</option>
          </select>
        </label>
        {mode === "character" ? (
          <>
            <label className="grid gap-1">
              Race
              <select className={field} value={race} onChange={(e) => setRace(Number(e.target.value))}>
                {RACES.map(([v, n]) => (
                  <option key={v} value={v}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1">
              Gender value (0 or 1)
              <select className={field} value={gender} onChange={(e) => setGender(Number(e.target.value))}>
                <option value={0}>0</option>
                <option value={1}>1</option>
              </select>
            </label>
            <label className="grid gap-1">
              Slot
              <select className={field} value={slot} onChange={(e) => setSlot(Number(e.target.value))}>
                {SLOTS.map(([v, n]) => (
                  <option key={v} value={v}>
                    {n} ({v})
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={custom} onChange={(e) => setCustom(e.target.checked)} /> Default face and hair
            </label>
          </>
        ) : (
          <label className="grid gap-1">
            Item type
            <select className={field} value={itemType} onChange={(e) => setItemType(Number(e.target.value))}>
              <option value={1}>Item (weapon, shield) 1</option>
              <option value={2}>Helm 2</option>
              <option value={4}>Shoulder 4</option>
              <option value={128}>Armor 128</option>
            </select>
          </label>
        )}
        <button type="button" className="tm-btn mt-2" onClick={show}>
          Show it
        </button>
        <pre className="mt-2 max-h-80 overflow-auto rounded bg-black p-2 text-[11px] whitespace-pre-wrap">{log.join("\n")}</pre>
      </div>
      <div ref={box} id="box" className="aspect-square w-full max-w-[600px] rounded border border-[#3a3022] bg-[#070605]" />
    </div>
  );
}
