"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { ARMOR_NAMES, CLASS_COLORS, SLOTS, armorAt, classById, kindsFor, raceById, type Region, type SlotKey } from "@/lib/transmog/data";
import {
  LAST_CHARACTER_KEY,
  STORAGE_KEY,
  listText,
  parseOutfits,
  readLastCharacter,
  readShareFragment,
  samePieces,
  shareFragment,
  upsertOutfit,
  type LastCharacter,
  type Look,
  type Outfit,
  type Piece,
  type Pieces,
} from "@/lib/transmog/outfits";
import { dressingRoomUrl, itemUrl } from "@/lib/transmog/wowhead";
import { transmog as copy } from "@/content/transmog";
import { api, ApiError, type CharacterResult, type Detail } from "./client";
import { whereText } from "./where";
import { ItemIcon, qualityColor } from "./ItemIcon";
import { Doll, Still } from "./Doll";
import { Preview, Stage } from "./Preview";
import { Browser } from "./Browser";
import { Start } from "./Start";

type Tab = "outfit" | "list" | "saved";

const WIDE = "(min-width: 1024px)";
/** Whether the browser sits beside the character (wide) or covers it (a phone). */
function useWide(): boolean {
  return useSyncExternalStore(
    (on) => {
      const m = window.matchMedia(WIDE);
      m.addEventListener("change", on);
      return () => m.removeEventListener("change", on);
    },
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
}

function wearingPieces(c: CharacterResult): Pieces {
  const out: Pieces = {};
  for (const w of c.wearing) out[w.slot] = { id: w.id, name: w.name, icon: w.icon };
  return out;
}

/** Whether an outfit is for this character's kind, so theirs is a fair Now to its New. */
const sameKind = (c: CharacterResult | null, l: Look) => c !== null && c.classId === l.classId && c.raceId === l.raceId;

function lastCharacter(): LastCharacter | null {
  try {
    return readLastCharacter(localStorage.getItem(LAST_CHARACTER_KEY));
  } catch {
    return null;
  }
}

export function Planner() {
  const [look, setLook] = useState<Look | null>(null);
  const [region, setRegion] = useState<Region>("us");
  const [character, setCharacter] = useState<CharacterResult | null>(null);
  const [pieces, setPieces] = useState<Pieces>({});
  const [got, setGot] = useState<SlotKey[]>([]);
  const [outfitId, setOutfitId] = useState<string | null>(null);
  const [outfitName, setOutfitName] = useState("");
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [tab, setTab] = useState<Tab>("outfit");
  const [active, setActive] = useState<SlotKey | null>(null);
  const [before, setBefore] = useState<Partial<Record<SlotKey, Piece | null>>>({});
  const [qualities, setQualities] = useState<Record<number, string>>({});
  const [details, setDetails] = useState<Record<number, Detail | "error">>({});
  const [flash, setFlash] = useState<string | null>(null);
  const [drawing, setDrawing] = useState(false);
  /** The last character, while they are being looked up to open on. */
  const [opening, setOpening] = useState<LastCharacter | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  /** Showing what the character wears now rather than the outfit. */
  const [comparing, setComparing] = useState(false);
  /** The race on the 3D model. It stays once known, so changing character keeps a model that still fits. */
  const [race3d, setRace3d] = useState<number | null>(null);
  /** The one element the 3D view is drawn in; `Stage` moves it to where it shows. */
  const [host] = useState(() => {
    if (typeof document === "undefined") return null;
    const el = document.createElement("div");
    el.className = "absolute inset-0";
    return el;
  });
  const asked = useRef(new Set<number>());
  const lookup = useRef(0);
  const wide = useWide();

  // Saved outfits, a shared link and the last character are read after hydration.
  // With no link, the planner opens on the last character.
  useEffect(() => {
    let live = true;
    const mine = ++lookup.current;
    const last = lastCharacter();
    /* eslint-disable react-hooks/set-state-in-effect -- reading storage and the fragment after hydration */
    try {
      setOutfits(parseOutfits(localStorage.getItem(STORAGE_KEY)));
    } catch {
      // Storage can be blocked; nothing saved shows.
    }
    const shared = readShareFragment(window.location.hash);
    if (shared) {
      setLook(shared.look);
      setPieces(shared.pieces);
      setGot(shared.got);
      setOutfitName(shared.name);
      setRace3d(shared.look.raceId);
      if (last?.region) setRegion(last.region);
    } else if (last) {
      setOpening(last);
      if (last.raceId) setRace3d(last.raceId);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
    if (!last) return;
    api
      .character(last.region, last.name, last.surname)
      .then((c) => {
        if (!live || mine !== lookup.current) return;
        setOpening(null);
        if (!shared) fromCharacter(last.region, c);
        else if (sameKind(c, shared.look)) setCharacter(c);
      })
      .catch((e) => {
        if (!live || mine !== lookup.current || shared) return;
        setOpening(null);
        setProblem(e instanceof ApiError ? e.message : "other");
      });
    return () => {
      live = false;
    };
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The sets are asked for once someone is chosen, so "Goes with this" has them ready.
  const started = look !== null;
  useEffect(() => {
    if (started) api.sets(region).catch(() => undefined);
  }, [started, region]);

  // Where each piece comes from is asked for on the punch list, once per item.
  // Pieces from a shared link carry ids only, so those are asked for at once
  // to fill in their names and icons.
  useEffect(() => {
    for (const piece of Object.values(pieces)) {
      if (!piece || asked.current.has(piece.id)) continue;
      if (tab !== "list" && piece.name && piece.icon) continue;
      asked.current.add(piece.id);
      api
        .item(region, piece.id)
        .then((d) => {
          setDetails((prev) => ({ ...prev, [d.id]: d }));
          if (d.quality) setQualities((prev) => ({ ...prev, [d.id]: d.quality! }));
          setPieces((prev) => {
            let changed = false;
            const next = { ...prev };
            for (const s of SLOTS) {
              const p = next[s.key];
              if (p && p.id === d.id && (!p.name || !p.icon)) {
                next[s.key] = { ...p, name: p.name ?? d.name, icon: p.icon ?? d.icon };
                changed = true;
              }
            }
            return changed ? next : prev;
          });
        })
        .catch(() => setDetails((prev) => ({ ...prev, [piece.id]: "error" })));
    }
  }, [pieces, region, tab]);

  // The address is the outfit, so a bookmark or a texted link saves all of it.
  useEffect(() => {
    if (!look) return;
    history.replaceState(null, "", `#${shareFragment(look, pieces, got, outfitName)}`);
  }, [look, pieces, got, outfitName]);

  // The browser covers the whole screen on a phone; the page under it holds still.
  useEffect(() => {
    if (!active || !window.matchMedia("(max-width: 1023px)").matches) return;
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = was;
    };
  }, [active]);

  const say = useCallback((message: string) => {
    setFlash(message);
    setTimeout(() => setFlash((m) => (m === message ? null : m)), 2200);
  }, []);

  /** The picture of the outfit, to the share sheet on a phone (Save Image) or a download elsewhere. */
  async function saveImage() {
    if (!look) return;
    setDrawing(true);
    try {
      const qs = new URLSearchParams({ o: shareFragment(look, pieces, got, outfitName), r: region });
      const res = await fetch(`/transmog/image?${qs}`);
      if (!res.ok) throw new Error(String(res.status));
      const file = new File([await res.blob()], copy.image.file, { type: "image/png" });
      // The link goes along with the picture, so texting it sends both.
      const withLink = { files: [file], text: location.href };
      if (navigator.canShare?.(withLink)) {
        await navigator.share(withLink).catch(() => undefined);
      } else if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] }).catch(() => undefined);
      } else {
        const url = URL.createObjectURL(file);
        const a = document.createElement("a");
        a.href = url;
        a.download = copy.image.file;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
      }
    } catch {
      say(copy.doll.imageFailed);
    } finally {
      setDrawing(false);
    }
  }

  function store(next: Outfit[]) {
    setOutfits(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Not remembered this time.
    }
  }

  function begin(nextLook: Look, nextPieces: Pieces, name = "", id: string | null = null, ticks: SlotKey[] = []) {
    // Whatever was still being looked up is no longer wanted.
    lookup.current++;
    setLook(nextLook);
    setRace3d(nextLook.raceId);
    setComparing(false);
    setPieces(nextPieces);
    setGot(ticks);
    setOutfitId(id);
    setOutfitName(name);
    setActive(null);
    setBefore({});
    setTab("outfit");
  }

  function fromCharacter(r: Region, c: CharacterResult) {
    setRegion(r);
    setCharacter(c);
    begin(
      { classId: c.classId, raceId: c.raceId, gender: c.gender, level: c.level, character: { region: r, name: c.name, surname: c.surname } },
      wearingPieces(c),
      c.name,
    );
  }

  function fromScratch(l: Look) {
    setCharacter(null);
    begin(l, {});
  }

  function save() {
    if (!look) return;
    const id = outfitId ?? crypto.randomUUID();
    const name = outfitName.trim() || copy.doll.defaultName;
    store(upsertOutfit(outfits, { id, name, savedAt: Date.now(), look, pieces, got }));
    setOutfitId(id);
    setOutfitName(name);
    say(copy.doll.saved);
  }

  function open(o: Outfit) {
    if (!sameKind(character, o.look)) setCharacter(null);
    if (o.look.character) setRegion(o.look.character.region);
    begin(o.look, o.pieces, o.name, o.id, o.got);
    window.scrollTo({ top: 0 });
  }

  async function copyText(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text);
      say(done);
    } catch {
      window.prompt("", text);
    }
  }

  function pick(slot: SlotKey) {
    setComparing(false);
    setActive(slot);
    setBefore((b) => (slot in b ? b : { ...b, [slot]: pieces[slot] ?? null }));
  }

  function wear(slot: SlotKey, piece: Piece | undefined, quality?: string) {
    setComparing(false);
    setPieces((prev) => {
      const next = { ...prev };
      if (piece) next[slot] = piece;
      else delete next[slot];
      return next;
    });
    if (piece && quality) setQualities((q) => ({ ...q, [piece.id]: quality }));
    setGot((g) => g.filter((k) => k !== slot));
  }

  const savedList = (
    <section>
      <h2 className="tm-title text-xl">{copy.outfits.title}</h2>
      <p className="mt-1 text-sm text-[var(--tm-dim)]">{copy.outfits.lede}</p>
      {outfits.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--tm-dim)]">{copy.outfits.empty}</p>
      ) : (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {outfits.map((o) => {
            const oc = classById(o.look.classId);
            const count = Object.keys(o.pieces).length;
            return (
              <li key={o.id} className="flex flex-wrap items-center gap-3 rounded-[4px] border border-[#2a2216] bg-[var(--tm-well)] p-2.5">
                <div className="flex -space-x-1.5">
                  {SLOTS.map((s) => o.pieces[s.key])
                    .filter(Boolean)
                    .slice(0, 4)
                    .map((p) => (
                      <ItemIcon key={p!.id} src={p!.icon} size={30} />
                    ))}
                </div>
                <div className="min-w-[8rem] flex-1">
                  <p className="tm-serif break-words text-[var(--tm-gold)]">{o.name}</p>
                  <p className="text-xs text-[var(--tm-dim)]">
                    {[o.look.character?.name, oc?.name, copy.outfits.pieces(count)].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <button type="button" className="tm-btn-quiet" onClick={() => open(o)}>
                  {copy.outfits.open}
                </button>
                <button
                  type="button"
                  className="px-1 text-xs text-[var(--tm-dim)] hover:text-[var(--tm-text)]"
                  onClick={() => store(outfits.filter((x) => x.id !== o.id))}
                >
                  {copy.outfits.remove}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );

  const worn = character ? wearingPieces(character) : null;
  const canCompare = worn !== null && !samePieces(worn, pieces);
  const shown = comparing && canCompare ? worn : pieces;

  // First in both returns below, so React keeps the one view as the page changes round it.
  const view =
    host && race3d
      ? createPortal(
          <>
            <Preview region={region} raceId={race3d} pieces={shown} fallback={<Still render={character?.render} />} />
            {canCompare ? (
              <div role="group" aria-label={copy.doll.compare} className="tm-compare">
                {([true, false] as const).map((now) => (
                  <button key={String(now)} type="button" aria-pressed={comparing === now} onClick={() => setComparing(now)}>
                    {now ? copy.doll.now : copy.doll.planned}
                  </button>
                ))}
              </div>
            ) : null}
          </>,
          host,
        )
      : null;

  if (!look) {
    return (
      <>
        {view}
        {/* Off screen but a real size, so the model can start loading before there is a place for it. */}
        <div aria-hidden="true" inert className="pointer-events-none invisible fixed top-0 left-0 h-[400px] w-[300px]">
          <Stage host={host} />
        </div>
        <div className="grid gap-6">
          {opening ? (
            <div className="tm-frame mx-auto grid w-full max-w-2xl justify-items-center gap-4 p-8 text-center">
              <p role="status" className="tm-title text-xl">
                {copy.start.opening(`${opening.name} ${opening.surname}`)}
              </p>
              <button
                type="button"
                className="tm-btn-quiet"
                onClick={() => {
                  lookup.current++;
                  setOpening(null);
                }}
              >
                {copy.start.someoneElse}
              </button>
            </div>
          ) : (
            <Start onCharacter={fromCharacter} onScratch={fromScratch} problem={problem} />
          )}
          {outfits.length ? <div className="tm-frame mx-auto w-full max-w-2xl p-4">{savedList}</div> : null}
        </div>
      </>
    );
  }

  const cls = classById(look.classId)!;
  const race = raceById(look.raceId);
  const chosen = SLOTS.filter((s) => pieces[s.key]);
  const ids = Object.fromEntries(chosen.map((s) => [s.key, pieces[s.key]!.id]));
  const threeD = dressingRoomUrl({ raceId: look.raceId, classId: look.classId, gender: look.gender, items: ids });
  const usable = (slot: SlotKey) => kindsFor(slot, cls, look.level).kinds.length > 0;
  const quality = (id: number) => qualities[id];
  const where = (id: number): string => {
    const d = details[id];
    if (d === "error") return whereText({ kind: "unknown" });
    return whereText(d?.source);
  };
  const who = look.character ? `${look.character.name} ${look.character.surname}`.trim() : null;

  return (
    <>
      {view}
      <div role="tablist" className="tm-tabs mb-3">
        {(["outfit", "list", "saved"] as const).map((k) => (
          <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)} className="tm-tab">
            {copy.tabs[k]}
            {k === "list" && chosen.length ? <span className="ml-1 text-xs opacity-70">{chosen.length}</span> : null}
          </button>
        ))}
      </div>

      {tab === "outfit" ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)] lg:items-start">
          <section className="tm-frame p-2.5 sm:p-3">
            <div className="mb-2 px-0.5">
              <input
                value={outfitName}
                onChange={(e) => setOutfitName(e.target.value.slice(0, 60))}
                placeholder={copy.doll.defaultName}
                aria-label={copy.doll.outfitName}
                className="tm-title w-full border-b border-transparent bg-transparent text-xl outline-none placeholder:text-[#8a7232] focus:border-[var(--tm-edge)]"
              />
              <p className="text-xs">
                {who ? <span className="text-[var(--tm-text)]">{who} · </span> : null}
                <span className="text-[var(--tm-dim)]">
                  {copy.doll.level} {look.level} {race?.name}{" "}
                </span>
                <span style={{ color: CLASS_COLORS[cls.id] }}>{cls.name}</span>
                <span className="text-[var(--tm-dim)]"> · {ARMOR_NAMES[armorAt(cls, look.level)]}</span>
              </p>
            </div>

            <Doll
              pieces={shown}
              quality={quality}
              active={active}
              usable={usable}
              render={character?.render}
              stage={
                // One 3D view: on a phone the browser takes it while it is open.
                wide || !active ? <Stage host={host} /> : undefined
              }
              onPick={pick}
            />

            <div className="mt-2.5 grid grid-cols-3 gap-1.5">
              <button type="button" className="tm-btn-quiet px-1" onClick={save}>
                {copy.doll.save}
              </button>
              <button type="button" className="tm-btn-quiet px-1" onClick={() => copyText(window.location.href, copy.doll.copied)}>
                {copy.doll.share}
              </button>
              <button type="button" className="tm-btn-quiet px-1" onClick={saveImage} disabled={drawing}>
                {drawing ? copy.doll.imageBusy : copy.doll.image}
              </button>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 text-xs">
              <p aria-live="polite" className="tm-serif min-h-5 text-[var(--tm-gold)]">
                {flash ?? <span className="text-[var(--tm-dim)]">{copy.doll.tapSlot}</span>}
              </p>
              <span className="flex flex-wrap gap-x-3 gap-y-1">
                <a href={threeD} target="_blank" rel="noreferrer" title={copy.doll.threeDNote} className="text-[var(--tm-dim)] underline-offset-2 hover:underline">
                  {copy.doll.threeD}
                </a>
                {canCompare ? (
                  <button
                    type="button"
                    className="text-[var(--tm-dim)] underline-offset-2 hover:underline"
                    onClick={() => {
                      setComparing(false);
                      setPieces(worn);
                    }}
                  >
                    {copy.doll.reset}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="text-[var(--tm-dim)] underline-offset-2 hover:underline"
                  onClick={() => {
                    setLook(null);
                    setCharacter(null);
                    setActive(null);
                    setProblem(null);
                    history.replaceState(null, "", window.location.pathname);
                  }}
                >
                  {copy.doll.change}
                </button>
              </span>
            </div>
          </section>

          {active ? (
            <Browser
              region={region}
              slot={active}
              cls={cls}
              level={look.level}
              pieces={pieces}
              before={before[active] ?? undefined}
              usable={usable}
              quality={quality}
              preview={wide ? null : <Stage host={host} />}
              onSlot={pick}
              onWear={wear}
              onWearMany={(set) => {
                for (const [slot, item] of Object.entries(set)) {
                  if (item) wear(slot as SlotKey, { id: item.id, name: item.name, icon: item.icon }, item.quality);
                }
              }}
              onClose={() => setActive(null)}
            />
          ) : (
            <aside className="tm-frame hidden p-6 text-center lg:block">
              <p className="tm-title text-lg">{copy.doll.tapSlot}</p>
              <p className="mx-auto mt-2 max-w-sm text-sm text-[var(--tm-dim)]">{copy.doll.flipNote}</p>
            </aside>
          )}
        </div>
      ) : null}

      {tab === "list" ? (
        <section className="tm-frame p-3 sm:p-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="tm-title text-xl">{copy.list.title}</h2>
              <p className="mt-1 text-sm text-[var(--tm-dim)]">{copy.list.lede}</p>
            </div>
            {chosen.length ? (
              <button
                type="button"
                className="tm-btn-quiet"
                onClick={() =>
                  copyText(
                    listText(
                      outfitName.trim() || copy.doll.defaultName,
                      chosen.map((s) => ({
                        slot: s.label,
                        name: pieces[s.key]!.name ?? `#${pieces[s.key]!.id}`,
                        where: where(pieces[s.key]!.id),
                        got: got.includes(s.key),
                      })),
                    ),
                    copy.list.copied,
                  )
                }
              >
                {copy.list.copy}
              </button>
            ) : null}
          </div>
          <p aria-live="polite" className="tm-serif mt-1 min-h-5 text-xs text-[var(--tm-gold)]">
            {flash}
          </p>
          {chosen.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--tm-dim)]">{copy.list.empty}</p>
          ) : (
            <ul className="mt-1 grid gap-1.5 lg:grid-cols-2">
              {chosen.map((s) => {
                const p = pieces[s.key]!;
                const done = got.includes(s.key);
                return (
                  <li key={s.key} className="flex items-start gap-3 rounded-[4px] border border-[#2a2216] bg-[var(--tm-well)] p-2.5">
                    <ItemIcon src={p.icon} quality={quality(p.id)} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] tracking-wider text-[var(--tm-dim)] uppercase">{s.label}</p>
                      <p className={`tm-serif break-words ${done ? "line-through opacity-60" : ""}`} style={{ color: qualityColor(quality(p.id)) }}>
                        {p.name ?? `#${p.id}`}
                      </p>
                      <p className="mt-0.5 text-sm">{where(p.id)}</p>
                      <a href={itemUrl(p.id)} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-[var(--tm-gold-soft)] underline underline-offset-2">
                        {copy.list.wowhead}
                      </a>
                    </div>
                    <label className="flex shrink-0 flex-col items-center gap-1 text-[10px] text-[var(--tm-dim)] uppercase">
                      <input
                        type="checkbox"
                        checked={done}
                        onChange={() => setGot((g) => (done ? g.filter((k) => k !== s.key) : [...g, s.key]))}
                        className="h-6 w-6 accent-[var(--tm-gold)]"
                      />
                      {copy.list.got}
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}

      {tab === "saved" ? (
        <div className="tm-frame p-3 sm:p-4">
          {savedList}
          <p className="mt-4 border-t border-[#2a2216] pt-3 text-xs text-[var(--tm-dim)]">{copy.doll.keep}</p>
        </div>
      ) : null}
    </>
  );
}
