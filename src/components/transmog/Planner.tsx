"use client";

import { useEffect, useRef, useState } from "react";
import { ARMOR_NAMES, SLOTS, armorAt, classById, queriesFor, raceById, type Region, type SlotKey } from "@/lib/transmog/data";
import {
  STORAGE_KEY,
  listText,
  parseOutfits,
  readShareFragment,
  shareFragment,
  upsertOutfit,
  type Look,
  type Outfit,
  type Pieces,
} from "@/lib/transmog/outfits";
import { dressingRoomUrl, itemUrl } from "@/lib/transmog/wowhead";
import { transmog as copy } from "@/content/transmog";
import { api, type CharacterResult, type Detail } from "./client";
import { whereText } from "./where";
import { ItemIcon } from "./ItemIcon";
import { Picker } from "./Picker";
import { Start } from "./Start";

const pill =
  "inline-flex items-center justify-center rounded-full border border-line px-4 py-2 text-sm font-semibold text-bright transition-colors hover:border-accent";

function wearingPieces(c: CharacterResult): Pieces {
  const out: Pieces = {};
  for (const w of c.wearing) out[w.slot] = { id: w.id, name: w.name, icon: w.icon };
  return out;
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
  const [picker, setPicker] = useState<SlotKey | null>(null);
  const [details, setDetails] = useState<Record<number, Detail | "error">>({});
  const [flash, setFlash] = useState<string | null>(null);
  const asked = useRef(new Set<number>());

  // Saved outfits and a shared link are both read after hydration.
  useEffect(() => {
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
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // Where each chosen piece comes from, asked once per item.
  useEffect(() => {
    for (const piece of Object.values(pieces)) {
      if (!piece || asked.current.has(piece.id)) continue;
      asked.current.add(piece.id);
      api
        .item(region, piece.id)
        .then((d) => {
          setDetails((prev) => ({ ...prev, [d.id]: d }));
          // A shared link carries ids only; fill in names and icons as they arrive.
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
  }, [pieces, region]);

  // The address is the outfit, so a bookmark or a texted link saves all of it.
  useEffect(() => {
    if (!look) return;
    history.replaceState(null, "", `#${shareFragment(look, pieces, got, outfitName)}`);
  }, [look, pieces, got, outfitName]);

  const [drawing, setDrawing] = useState(false);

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
      say(copy.builder.imageFailed);
    } finally {
      setDrawing(false);
    }
  }

  function say(message: string) {
    setFlash(message);
    setTimeout(() => setFlash((m) => (m === message ? null : m)), 2000);
  }

  function store(next: Outfit[]) {
    setOutfits(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Not remembered this time.
    }
  }

  function begin(nextLook: Look, nextPieces: Pieces, name = "") {
    setLook(nextLook);
    setPieces(nextPieces);
    setGot([]);
    setOutfitId(null);
    setOutfitName(name);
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
    const name = outfitName.trim() || copy.builder.defaultName;
    store(upsertOutfit(outfits, { id, name, savedAt: Date.now(), look, pieces, got }));
    setOutfitId(id);
    setOutfitName(name);
    say(copy.builder.saved);
  }

  function open(o: Outfit) {
    setCharacter(null);
    if (o.look.character) setRegion(o.look.character.region);
    setLook(o.look);
    setPieces(o.pieces);
    setGot(o.got);
    setOutfitId(o.id);
    setOutfitName(o.name);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function copyText(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text);
      say(done);
    } catch {
      window.prompt("", text);
    }
  }

  const savedList = (
    <section className="mt-10">
      <h2 className="text-2xl font-bold tracking-tight text-bright">{copy.outfits.title}</h2>
      <p className="mt-1 text-sm">{copy.outfits.lede}</p>
      {outfits.length === 0 ? (
        <p className="mt-4 text-sm">{copy.outfits.empty}</p>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {outfits.map((o) => {
            const cls = classById(o.look.classId);
            const count = Object.keys(o.pieces).length;
            return (
              <li key={o.id} className="glass flex flex-wrap items-center gap-3 rounded-2xl p-3">
                <div className="flex -space-x-2">
                  {SLOTS.map((s) => o.pieces[s.key])
                    .filter(Boolean)
                    .slice(0, 3)
                    .map((p) => (
                      <ItemIcon key={p!.id} src={p!.icon} size={32} />
                    ))}
                </div>
                <div className="min-w-[8rem] flex-1">
                  <p className="font-semibold break-words text-bright">{o.name}</p>
                  <p className="text-xs">
                    {[o.look.character?.name, cls?.name, copy.outfits.pieces(count)].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <button className={pill} onClick={() => open(o)}>
                  {copy.outfits.open}
                </button>
                <button
                  className="rounded-full px-2 py-2 text-xs font-semibold text-body hover:text-bright"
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

  if (!look) {
    return (
      <>
        <Start onCharacter={fromCharacter} onScratch={fromScratch} />
        {savedList}
      </>
    );
  }

  const cls = classById(look.classId);
  const race = raceById(look.raceId);
  const chosen = SLOTS.filter((s) => pieces[s.key]);
  const ids = Object.fromEntries(chosen.map((s) => [s.key, pieces[s.key]!.id]));
  const where = (id: number): string => {
    const d = details[id];
    if (d === "error") return whereText({ kind: "unknown" });
    return whereText(d?.source);
  };
  const subtitle = [
    look.character ? `${look.character.name} ${look.character.surname}`.trim() : null,
    `${copy.builder.level} ${look.level}`,
    race?.name,
    cls?.name,
    cls ? `${ARMOR_NAMES[armorAt(cls, look.level)]} ${copy.builder.armor}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <section className="glass rounded-[28px] p-4 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          {character?.render ? (
            <figure className="relative mx-auto w-full max-w-[220px] shrink-0 sm:mx-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={character.render} alt="" className="aspect-[3/4] w-full object-cover object-top" />
              <figcaption className="mt-1 text-center font-mono text-xs uppercase">{copy.builder.wearing}</figcaption>
            </figure>
          ) : null}
          <div className="min-w-0 flex-1">
            <input
              value={outfitName}
              onChange={(e) => setOutfitName(e.target.value.slice(0, 60))}
              placeholder={copy.builder.defaultName}
              aria-label={copy.builder.outfitName}
              className="w-full border-b border-transparent bg-transparent text-2xl font-bold tracking-tight text-bright outline-none focus:border-accent sm:text-3xl"
            />
            <p className="mt-1 text-sm">{subtitle}</p>

            <div className="mt-5 flex flex-wrap gap-2">
              <a
                href={dressingRoomUrl({ raceId: look.raceId, classId: look.classId, gender: look.gender, items: ids })}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-ink"
              >
                {copy.builder.threeD}
              </a>
              <button className={pill} onClick={save}>
                {copy.builder.save}
              </button>
              <button
                className={pill}
                onClick={() => copyText(window.location.href, copy.builder.copied)}
              >
                {copy.builder.share}
              </button>
              <button className={pill} onClick={saveImage} disabled={drawing}>
                {drawing ? copy.builder.imageBusy : copy.builder.image}
              </button>
            </div>
            <p className="mt-2 text-xs">{copy.builder.threeDNote}</p>
            <p className="mt-2 text-xs">{copy.builder.keep}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {character ? (
                <button className={pill} onClick={() => setPieces(wearingPieces(character))}>
                  {copy.builder.reset}
                </button>
              ) : null}
              <button
                className={pill}
                onClick={() => {
                  setLook(null);
                  setCharacter(null);
                  history.replaceState(null, "", window.location.pathname);
                }}
              >
                {copy.builder.change}
              </button>
            </div>
            <p aria-live="polite" className="mt-2 h-5 text-sm font-semibold text-accent">
              {flash}
            </p>
          </div>
        </div>

        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {SLOTS.filter((s) => pieces[s.key] || (cls && queriesFor(s.key, cls, look.level).length)).map((s) => {
            const p = pieces[s.key];
            const d = p ? details[p.id] : undefined;
            return (
              <li key={s.key} className="flex min-w-0 items-center gap-2 rounded-2xl border border-line bg-surface p-2">
                <button
                  onClick={() => setPicker(s.key)}
                  aria-label={`${p ? copy.builder.swap : copy.builder.pick}: ${s.label}`}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-left hover:bg-raised"
                >
                  <ItemIcon src={p?.icon} size={40} quality={d && d !== "error" ? d.quality : undefined} />
                  <span className="min-w-0">
                    <span className="block font-mono text-[11px] tracking-wider uppercase">{s.label}</span>
                    <span className={`block font-semibold break-words ${p ? "text-bright" : "text-body"}`}>
                      {p ? (p.name ?? `#${p.id}`) : copy.builder.empty}
                    </span>
                  </span>
                  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" className="ml-auto shrink-0 text-body">
                    <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                {p ? (
                  <button
                    aria-label={`${copy.builder.clear} ${s.label}`}
                    onClick={() =>
                      setPieces((prev) => {
                        const next = { ...prev };
                        delete next[s.key];
                        return next;
                      })
                    }
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-bright hover:border-accent"
                  >
                    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                      <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-bright">{copy.list.title}</h2>
            <p className="mt-1 text-sm">{copy.list.lede}</p>
          </div>
          {chosen.length ? (
            <button
              className={pill}
              onClick={() =>
                copyText(
                  listText(
                    outfitName.trim() || copy.builder.defaultName,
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
        {chosen.length === 0 ? (
          <p className="mt-4 text-sm">{copy.list.empty}</p>
        ) : (
          <ul className="mt-4 grid gap-2">
            {chosen.map((s) => {
              const p = pieces[s.key]!;
              const done = got.includes(s.key);
              return (
                <li key={s.key} className="glass flex items-start gap-3 rounded-2xl p-3">
                  <input
                    type="checkbox"
                    checked={done}
                    aria-label={`${copy.list.got}: ${p.name ?? p.id}`}
                    onChange={() => setGot((g) => (done ? g.filter((k) => k !== s.key) : [...g, s.key]))}
                    className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent)]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[11px] tracking-wider uppercase">{s.label}</p>
                    <p className={`font-semibold break-words text-bright ${done ? "line-through opacity-60" : ""}`}>{p.name ?? `#${p.id}`}</p>
                    <p className="text-sm">{where(p.id)}</p>
                    <a href={itemUrl(p.id)} target="_blank" rel="noreferrer" className="mt-1 inline-block text-sm font-semibold text-accent">
                      {copy.list.wowhead}
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {savedList}

      {picker && cls ? (
        <Picker
          region={region}
          slot={picker}
          classId={cls.id}
          level={look.level}
          chosen={pieces[picker]?.id}
          onClose={() => setPicker(null)}
          onPick={(piece) => {
            setPieces((prev) => ({ ...prev, [picker]: piece }));
            setGot((g) => g.filter((k) => k !== picker));
            setPicker(null);
          }}
        />
      ) : null}
    </>
  );
}
