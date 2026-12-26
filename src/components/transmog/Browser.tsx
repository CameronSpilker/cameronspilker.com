"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MAX_LEVEL, QUALITY_COLORS, SLOTS, kindsFor, type ClassInfo, type Region, type SlotKey } from "@/lib/transmog/data";
import { DEFAULT_FILTERS, PREFS_KEY, QUALITIES, SOON, browse, lookIndex, readPrefs, stepLook, toggle, type Filters, type LookGroup, type Prefs, type SortBy } from "@/lib/transmog/browse";
import { goesWith, setLevel, setSlots, setsFor, type ArmorSet } from "@/lib/transmog/sets";
import type { Piece, Pieces } from "@/lib/transmog/outfits";
import { transmog as copy } from "@/content/transmog";
import { itemUrl } from "@/lib/transmog/wowhead";
import { whereText } from "./where";
import { api, type Detail, type Found, type SetWithIcons } from "./client";
import { ItemIcon, qualityColor } from "./ItemIcon";
import { SlotStrip } from "./Doll";

const t = copy.browser;
const label = (key: SlotKey) => SLOTS.find((s) => s.key === key)?.label ?? key;
const PAGE = 60;
/** Items in an opened look whose sources are asked for. A look rarely has more; past this, Wowhead has them. */
const SOURCES = 8;
/** Looks whose models are asked for ahead, so Next has its answer waiting. */
const AHEAD = 10;

const asPiece = (i: Found): Piece => ({ id: i.id, name: i.name, icon: i.icon });

function Icon({ d, size = 16 }: { d: string; size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
const STAR = "M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6z";
const EYE_OFF = "M2 2l12 12M6.6 6.7A2 2 0 0 0 9.3 9.4M4.3 4.4C2.8 5.4 1.8 6.8 1.5 8c.8 2.5 3.4 4.5 6.5 4.5 1.3 0 2.5-.3 3.5-.9M7 3.6c.3 0 .7-.1 1-.1 3.1 0 5.7 2 6.5 4.5-.3.8-.7 1.6-1.3 2.2";
const EYE = "M1.5 8C2.3 5.5 4.9 3.5 8 3.5s5.7 2 6.5 4.5c-.8 2.5-3.4 4.5-6.5 4.5S2.3 10.5 1.5 8zM8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z";
const CLOSE = "M3.5 3.5l9 9M12.5 3.5l-9 9";
const BACK = "M10 3L5 8l5 5";
const ON = "M6 3l5 5-5 5";
const FUNNEL = "M2 3h12l-4.5 5.5V13l-3-1.5V8.5z";

/**
 * Browsing one slot's looks beside the character. A full screen panel on a
 * phone, the right hand column on a wide screen. Tapping a look puts it on at
 * once, so flicking down the list is trying things on.
 */
export function Browser({
  region,
  slot,
  cls,
  level,
  pieces,
  before,
  usable,
  quality,
  preview,
  onSlot,
  onWear,
  onWearMany,
  onClose,
}: {
  region: Region;
  slot: SlotKey;
  cls: ClassInfo;
  level: number;
  pieces: Pieces;
  /** What the slot held when browsing started, for Put back. */
  before: Piece | undefined;
  usable: (slot: SlotKey) => boolean;
  quality: (id: number) => string | undefined;
  /** Where the 3D view goes, on a phone only: on a wide screen the character beside it has one. */
  preview: React.ReactNode;
  onSlot: (slot: SlotKey) => void;
  onWear: (slot: SlotKey, piece: Piece | undefined, quality?: string) => void;
  onWearMany: (pieces: Partial<Record<SlotKey, Found>>) => void;
  onClose: () => void;
}) {
  const [view, setView] = useState<"looks" | "sets">("looks");
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [panel, setPanel] = useState(false);
  // The list as filtered, and the slot it is for, which is what Next and Previous walk.
  const [listed, setListed] = useState<{ slot: SlotKey; looks: LookGroup[] } | null>(null);
  const [prefs, setPrefs] = useState<Prefs>(() => {
    try {
      return readPrefs(localStorage.getItem(PREFS_KEY));
    } catch {
      return readPrefs(null);
    }
  });
  const [toast, setToast] = useState<number | null>(null);

  const { kinds, defaults } = useMemo(() => kindsFor(slot, cls, level), [slot, cls, level]);
  const [picked, setPicked] = useState<{ slot: SlotKey; keys: string[] }>({ slot, keys: defaults });
  const chosenKinds = picked.slot === slot ? picked.keys : defaults;

  function savePrefs(next: Prefs) {
    setPrefs(next);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      // Kept for this visit only.
    }
  }

  const current = pieces[slot];
  const order = listed?.slot === slot ? listed.looks : NO_LOOKS;
  const at = lookIndex(order, current?.id);
  const step = (by: 1 | -1) => {
    const next = stepLook(order, current?.id, by)?.pick as Found | undefined;
    if (next) onWear(slot, asPiece(next), next.quality);
  };

  // Ask what to draw for the next few looks before they are wanted, in fixed
  // runs of ten so visitors share the cached answers.
  const run = order.length ? Math.floor(((at + 1) % order.length) / AHEAD) : 0;
  useEffect(() => {
    const ids = order.slice(run * AHEAD, (run + 1) * AHEAD).map((l) => l.pick.id);
    if (ids.length) api.models(region, ids).catch(() => undefined);
  }, [region, order, run]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        if (panel || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest?.("input, textarea")) return;
        e.preventDefault();
        step(e.key === "ArrowRight" ? 1 : -1);
        return;
      }
      if (e.key !== "Escape") return;
      if (panel) setPanel(false);
      else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // On a phone the 3D view gives up most of its height once the list is
  // scrolled, so there is room to browse, and comes back at the top. Two
  // thresholds, so the list growing under the finger cannot flip it back.
  const [compact, setCompact] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const onScroll = () => {
    const y = list.current?.scrollTop ?? 0;
    if (!compact && y > 48) setCompact(true);
    else if (compact && y < 4) setCompact(false);
  };

  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }));
  const soon = Math.min(level + SOON, MAX_LEVEL);
  const caps = ["soon", ...(level < MAX_LEVEL ? (["now"] as const) : []), "any"] as const;
  const capLabel = filters.cap === "soon" ? t.caps.soon(soon) : t.caps[filters.cap];

  // What is on, in words, and how many filters moved from where they start.
  const looks = view === "looks";
  const kindsMoved = kinds.length > 1 && chosenKinds.join(",") !== defaults.join(",");
  const changed = looks
    ? [kindsMoved, filters.cap !== "soon", filters.qualities.length > 0, filters.sort !== "level", filters.text.trim() !== "", filters.favouritesOnly, filters.showHidden].filter(Boolean).length
    : Number(filters.cap !== "soon");
  const summary = looks
    ? [
        kinds.length > 1 ? kinds.filter((k) => chosenKinds.includes(k.key)).map((k) => k.label).join(", ") : null,
        capLabel,
        filters.qualities.length ? filters.qualities.map((q) => t.qualities[q]).join(", ") : null,
        filters.text.trim() ? t.named(filters.text.trim()) : null,
        filters.favouritesOnly ? t.favourites : null,
        filters.sort !== "level" ? t.sorts[filters.sort] : null,
      ].filter((x): x is string => Boolean(x))
    : [capLabel];

  return (
    <section
      aria-label={label(slot)}
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[var(--tm-bg)] lg:sticky lg:top-3 lg:z-auto lg:h-[calc(100dvh-8.5rem)] lg:bg-transparent"
    >
      <div className="tm-frame flex min-h-0 flex-1 flex-col overflow-hidden max-lg:rounded-none max-lg:border-x-0 max-lg:border-t-0">
        <header className="flex items-center gap-2 px-3 pt-[max(0.6rem,env(safe-area-inset-top))]">
          <h2 className="tm-title min-w-0 flex-1 truncate text-xl">{label(slot)}</h2>
          {before && before.id !== current?.id ? (
            <button type="button" className="tm-btn-quiet min-h-9 px-2.5 text-xs" onClick={() => onWear(slot, before)}>
              {t.putBack}
            </button>
          ) : null}
          {current ? (
            <button type="button" className="tm-btn-quiet min-h-9 px-2.5 text-xs" onClick={() => onWear(slot, undefined)}>
              {t.takeOff}
            </button>
          ) : null}
          <button type="button" onClick={onClose} className="tm-btn min-h-9 px-4 text-sm lg:hidden">
            {t.done}
          </button>
          <button type="button" onClick={onClose} aria-label={t.close} className="tm-btn-quiet hidden min-h-9 w-9 px-0 lg:inline-flex">
            <Icon d={CLOSE} />
          </button>
        </header>

        {preview ? (
          <div
            className={`relative mx-3 mt-2 shrink-0 overflow-hidden rounded-[4px] border border-[#2a2216] bg-[radial-gradient(ellipse_at_50%_35%,#2b2417_0%,#0d0b08_70%)] transition-[height] duration-200 motion-reduce:transition-none ${compact ? "h-[16dvh] min-h-28" : "h-[34dvh] min-h-48"}`}
          >
            {/* The model keeps its full size and the box crops it from the top, so a helm or shoulders stay in view. */}
            <div className="absolute inset-x-0 top-0 h-[34dvh] min-h-48">{preview}</div>
          </div>
        ) : null}

        <div className="lg:hidden">
          <SlotStrip pieces={pieces} quality={quality} active={slot} usable={usable} onPick={onSlot} />
        </div>

        {/* Flip through the list on the character: the quickest way to see what looks good. */}
        <div className="mx-3 mt-1 flex items-center gap-2 rounded-[4px] border border-[#2a2216] bg-[var(--tm-well)] p-1.5 lg:mt-3">
          <button type="button" aria-label={t.previous} disabled={!order.length} onClick={() => step(-1)} className="tm-step">
            <Icon d={BACK} size={22} />
          </button>
          <ItemIcon src={current?.icon} quality={current ? quality(current.id) : undefined} size={36} />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] tracking-wider text-[var(--tm-dim)] uppercase">
              {t.wearing}
              {at >= 0 ? ` · ${t.position(at + 1, order.length)}` : null}
            </p>
            <p aria-live="polite" className="tm-serif line-clamp-2 text-sm leading-tight" style={{ color: current ? qualityColor(quality(current.id)) : "var(--tm-dim)" }}>
              {current ? (current.name ?? `#${current.id}`) : copy.doll.empty}
            </p>
          </div>
          <button type="button" aria-label={t.next} disabled={!order.length} onClick={() => step(1)} className="tm-step">
            <Icon d={ON} size={22} />
          </button>
        </div>

        <div role="tablist" className="tm-tabs mx-3 mt-2">
          {(["looks", "sets"] as const).map((v) => (
            <button key={v} role="tab" type="button" aria-selected={view === v} onClick={() => setView(v)} className="tm-tab py-2">
              {t[v]}
            </button>
          ))}
        </div>

        {/* One button holds every filter; the line beside it says what is on. */}
        <div className="flex items-center gap-2 px-3 py-2">
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={panel}
            aria-label={changed ? t.filtersOn(changed) : t.filters}
            className="tm-chip"
            aria-pressed={changed > 0}
            onClick={() => setPanel(true)}
          >
            <Icon d={FUNNEL} size={14} />
            {t.filters}
            {changed ? <span className="tm-count">{changed}</span> : null}
          </button>
          <p className="min-w-0 flex-1 text-xs leading-snug text-[var(--tm-dim)]">{summary.join(" · ")}</p>
        </div>

        <div
          ref={list}
          onScroll={preview ? onScroll : undefined}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1.5 pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          {view === "looks" ? (
            <Looks
              key={`${slot}:${chosenKinds.join(",")}`}
              region={region}
              slot={slot}
              level={level}
              kinds={chosenKinds}
              filters={filters}
              onFilters={set}
              onLooks={setListed}
              prefs={prefs}
              wearing={current?.id}
              onWear={(item) => onWear(slot, asPiece(item), item.quality)}
              onFav={(key) => savePrefs({ ...prefs, favourites: toggle(prefs.favourites, key) })}
              onHide={(key) => {
                const hiding = !prefs.hidden.includes(key);
                savePrefs({ ...prefs, hidden: toggle(prefs.hidden, key) });
                setToast(hiding ? key : null);
              }}
            />
          ) : (
            <Sets region={region} cls={cls} level={level} cap={filters.cap} usable={usable} onWear={onWearMany} />
          )}
        </div>

        <GoesWith
          region={region}
          slot={slot}
          cls={cls}
          level={level}
          cap={filters.cap}
          pieces={pieces}
          appearance={at >= 0 ? order[at].pick.appearance : undefined}
          usable={usable}
          onWear={onWearMany}
        />

        {toast !== null ? (
          <div role="status" className="tm-tip mx-3 mb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center gap-3 px-3 py-2 text-sm">
            <span className="flex-1">{t.hiddenToast}</span>
            <button
              type="button"
              className="tm-serif text-[var(--tm-gold)]"
              onClick={() => {
                savePrefs({ ...prefs, hidden: prefs.hidden.filter((k) => k !== toast) });
                setToast(null);
              }}
            >
              {t.undo}
            </button>
            <button type="button" aria-label={t.close} onClick={() => setToast(null)} className="text-[var(--tm-dim)]">
              <Icon d={CLOSE} size={14} />
            </button>
          </div>
        ) : null}
      </div>

      {panel ? (
        <FilterPanel
          view={view}
          kinds={kinds}
          chosenKinds={chosenKinds}
          onKinds={(keys) => setPicked({ slot, keys })}
          caps={caps}
          soon={soon}
          filters={filters}
          set={set}
          hiddenCount={prefs.hidden.length}
          count={view === "looks" && listed?.slot === slot ? order.length : null}
          onReset={() => {
            setFilters(DEFAULT_FILTERS);
            setPicked({ slot, keys: defaults });
          }}
          onClose={() => setPanel(false)}
        />
      ) : null}
    </section>
  );
}

const NO_LOOKS: LookGroup[] = [];

/**
 * The rest of the worn piece's armor set, along the foot of the browser, where
 * coming and going never moves the list. Each piece goes on with a tap.
 */
function GoesWith({
  region,
  slot,
  cls,
  level,
  cap,
  pieces,
  appearance,
  usable,
  onWear,
}: {
  region: Region;
  slot: SlotKey;
  cls: ClassInfo;
  level: number;
  cap: Filters["cap"];
  pieces: Pieces;
  appearance: number | undefined;
  usable: (slot: SlotKey) => boolean;
  onWear: (pieces: Partial<Record<SlotKey, Found>>) => void;
}) {
  const [sets, setSets] = useState<SetWithIcons[]>([]);
  useEffect(() => {
    let live = true;
    // Without the sets there is simply no suggestion.
    api.sets(region).then((s) => live && setSets(s)).catch(() => undefined);
    return () => {
      live = false;
    };
  }, [region]);

  const fit = useMemo(() => setsFor(sets as ArmorSet[], cls, level, cap), [sets, cls, level, cap]);
  const id = pieces[slot]?.id;
  const found = useMemo(() => (id ? goesWith(fit, slot, { id, appearance }) : null), [fit, slot, id, appearance]);
  const rest = Object.entries(found?.rest ?? {}).filter(([k, p]) => usable(k as SlotKey) && pieces[k as SlotKey]?.id !== p.id) as [SlotKey, Found][];
  if (!found || !rest.length) return null;

  return (
    <div className="flex items-center gap-2 border-t border-[var(--tm-edge)] bg-[var(--tm-panel)] px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] leading-snug text-[var(--tm-dim)]">
          {t.goesWith}: <span className="tm-serif text-[var(--tm-gold-soft)]">{found.set.name}</span>
        </p>
        <div className="tm-scroll-x mt-1 flex gap-1.5 p-0.5">
          {rest.map(([k, p]) => (
            <button key={k} type="button" aria-label={t.wearPiece(label(k), p.name)} title={`${label(k)}: ${p.name}`} onClick={() => onWear({ [k]: p })}>
              <ItemIcon src={p.icon} quality={p.quality} size={36} />
            </button>
          ))}
        </div>
      </div>
      <button type="button" className="tm-btn min-h-10 shrink-0 px-3 text-sm" onClick={() => onWear(Object.fromEntries(rest))}>
        {t.wearAll}
      </button>
    </div>
  );
}

type Loaded = { state: "loading" } | { state: "error" } | { state: "ready"; items: Found[] };

function Looks({
  region,
  slot,
  level,
  kinds,
  filters,
  onFilters,
  onLooks,
  prefs,
  wearing,
  onWear,
  onFav,
  onHide,
}: {
  region: Region;
  slot: SlotKey;
  level: number;
  kinds: string[];
  filters: Filters;
  onFilters: (patch: Partial<Filters>) => void;
  /** The looks the filters show, in order, for Next and Previous and the filter sheet's button. */
  onLooks: (listed: { slot: SlotKey; looks: LookGroup[] } | null) => void;
  prefs: Prefs;
  wearing: number | undefined;
  onWear: (item: Found) => void;
  onFav: (key: number) => void;
  onHide: (key: number) => void;
}) {
  const [loaded, setLoaded] = useState<Loaded>({ state: "loading" });
  const [tries, setTries] = useState(0);
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    let live = true;
    Promise.all(kinds.map((k) => api.catalog(region, slot, k)))
      .then((lists) => live && setLoaded({ state: "ready", items: lists.flat() }))
      .catch(() => live && setLoaded({ state: "error" }));
    return () => {
      live = false;
    };
  }, [region, slot, kinds, tries]);

  const result = useMemo(
    () => (loaded.state === "ready" ? browse(loaded.items, level, filters, prefs) : null),
    [loaded, level, filters, prefs],
  );
  useEffect(() => onLooks(result ? { slot, looks: result.looks } : null), [slot, result, onLooks]);

  if (loaded.state === "loading") return <p className="tm-serif px-2 py-6 text-center text-sm text-[var(--tm-dim)]">{t.loading}</p>;
  if (loaded.state === "error")
    return (
      <div className="px-2 py-6 text-center text-sm">
        <p>{t.error}</p>
        <button
          type="button"
          className="tm-btn-quiet mt-3"
          onClick={() => {
            setLoaded({ state: "loading" });
            setTries((n) => n + 1);
          }}
        >
          {t.retry}
        </button>
      </div>
    );

  const { looks, total, aboveCap } = result!;
  const favs = new Set(prefs.favourites);
  const hidden = new Set(prefs.hidden);
  const narrowed = filters.qualities.length > 0 || filters.text.trim() !== "";

  return (
    <>
      {/* What the filters leave out, so a short list never reads as everything there is. */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 px-2 pt-1 pb-2">
        <p className="min-w-0 flex-1 text-[11px] tracking-wider text-[var(--tm-dim)] uppercase">{t.showing(looks.length, total)}</p>
        {aboveCap > 0 || narrowed ? (
          <div className="flex w-full flex-wrap gap-1.5">
            {aboveCap > 0 ? (
              <button type="button" className="tm-chip" onClick={() => onFilters({ cap: "any" })}>
                {t.aboveCap(aboveCap)}
              </button>
            ) : null}
            {narrowed ? (
              <button type="button" className="tm-chip" onClick={() => onFilters({ qualities: [], text: "" })}>
                {t.clear}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      {!looks.length ? <p className="px-2 py-6 text-center text-sm text-[var(--tm-dim)]">{t.none}</p> : null}
      <ul>
        {looks.slice(0, shown).map((g) => (
          <LookRow
            key={g.key}
            region={region}
            look={g}
            wearing={wearing}
            fav={favs.has(g.key)}
            hidden={hidden.has(g.key)}
            open={open === g.key}
            onOpen={() => setOpen(open === g.key ? null : g.key)}
            onWear={onWear}
            onFav={() => onFav(g.key)}
            onHide={() => onHide(g.key)}
          />
        ))}
      </ul>
      {looks.length > shown ? (
        <button type="button" className="tm-btn-quiet mx-auto mt-3 flex" onClick={() => setShown((n) => n + PAGE)}>
          {t.showMore(Math.min(PAGE, looks.length - shown))}
        </button>
      ) : null}
    </>
  );
}

function ItemLine({ item, small, tag }: { item: Found; small?: boolean; tag?: string }) {
  return (
    <span className="min-w-0 flex-1">
      <span className={`tm-serif block leading-snug break-words ${small ? "text-[13px]" : "text-[15px]"}`} style={{ color: qualityColor(item.quality) }}>
        {item.name}
        {tag ? <span className="tm-tag ml-1.5 align-[1px]">{tag}</span> : null}
      </span>
      <span className="block text-[11px] text-[var(--tm-dim)]">
        {[small ? t.qualities[item.quality ?? ""] : item.kind, t.level(item.requiredLevel), t.ilvl(item.ilvl)].filter(Boolean).join(" · ")}
      </span>
    </span>
  );
}

function LookRow({
  region,
  look,
  wearing,
  fav,
  hidden,
  open,
  onOpen,
  onWear,
  onFav,
  onHide,
}: {
  region: Region;
  look: LookGroup;
  wearing: number | undefined;
  fav: boolean;
  hidden: boolean;
  open: boolean;
  onOpen: () => void;
  onWear: (item: Found) => void;
  onFav: () => void;
  onHide: () => void;
}) {
  const items = look.items as Found[];
  const pick = look.pick as Found;
  const on = items.some((i) => i.id === wearing);
  const others = items.length - 1;
  return (
    <li
      className={`rounded-[4px] border ${on ? "border-[var(--tm-edge-hi)] bg-[#221c12]" : "border-transparent"} ${hidden ? "opacity-50" : ""}`}
    >
      <div className="flex items-center gap-1 pr-1">
        <button type="button" onClick={() => onWear(pick)} aria-pressed={on} className="flex min-w-0 flex-1 items-center gap-2.5 p-1.5 text-left">
          <ItemIcon src={pick.icon} quality={pick.quality} size={42} />
          <ItemLine item={pick} tag={others > 0 ? t.easiest : undefined} />
        </button>
        <button
          type="button"
          onClick={onFav}
          aria-pressed={fav}
          aria-label={fav ? copy.browser.unfav : copy.browser.fav}
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-[4px] ${fav ? "text-[var(--tm-gold)] [&_path]:fill-current" : "text-[#6b5c40]"}`}
        >
          <Icon d={STAR} size={18} />
        </button>
        <button
          type="button"
          onClick={onHide}
          aria-label={hidden ? copy.browser.unhide : copy.browser.hide}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-[4px] text-[#6b5c40]"
        >
          <Icon d={hidden ? EYE : EYE_OFF} size={18} />
        </button>
      </div>
      {others > 0 ? (
        <button type="button" onClick={onOpen} aria-expanded={open} className="ml-[3.6rem] pb-1.5 text-left text-[11px] text-[var(--tm-gold-soft)]">
          {open ? copy.browser.fewer : copy.browser.sameLook(others)}
        </button>
      ) : null}
      {open ? <Ways region={region} items={items} wearing={wearing} onWear={onWear} /> : null}
    </li>
  );
}

/**
 * Every item that has one look, easiest first, each with where it comes
 * from. Sources are asked for only once a look is opened, and each item's
 * answer is kept on the server, so browsing never asks Blizzard for them.
 */
function Ways({ region, items, wearing, onWear }: { region: Region; items: Found[]; wearing: number | undefined; onWear: (item: Found) => void }) {
  const [details, setDetails] = useState<Record<number, Detail | "error">>({});
  const ids = items.slice(0, SOURCES).map((i) => i.id).join(",");

  useEffect(() => {
    let live = true;
    for (const id of ids.split(",").map(Number)) {
      api
        .item(region, id)
        .then((d) => live && setDetails((prev) => ({ ...prev, [id]: d })))
        .catch(() => live && setDetails((prev) => ({ ...prev, [id]: "error" })));
    }
    return () => {
      live = false;
    };
  }, [region, ids]);

  const where = (id: number) => {
    const d = details[id];
    return d === "error" ? whereText({ kind: "unknown" }) : whereText(d?.source);
  };

  return (
    <div className="ml-[3.1rem] border-l border-[#3a3022] pb-1.5">
      <p className="px-2 pb-1 text-[11px] text-[var(--tm-dim)]">{t.easiestNote}</p>
      <ul>
        {items.map((i, n) => (
          <li key={i.id} className="flex items-center gap-1 pr-1">
            <button
              type="button"
              onClick={() => onWear(i)}
              aria-pressed={i.id === wearing}
              className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1 text-left"
            >
              <ItemIcon src={i.icon} quality={i.quality} size={28} />
              <span className="min-w-0 flex-1">
                <ItemLine item={i} small tag={n === 0 ? t.easiest : undefined} />
                {n < SOURCES ? <span className="block text-[11px] text-[var(--tm-text)]">{where(i.id)}</span> : null}
              </span>
            </button>
            <a
              href={itemUrl(i.id)}
              target="_blank"
              rel="noreferrer"
              aria-label={t.sourcesLabel(i.name)}
              className="shrink-0 px-1.5 py-1 text-[11px] text-[var(--tm-gold-soft)] underline"
            >
              {t.sources}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Sets({
  region,
  cls,
  level,
  cap,
  usable,
  onWear,
}: {
  region: Region;
  cls: ClassInfo;
  level: number;
  cap: Filters["cap"];
  usable: (slot: SlotKey) => boolean;
  onWear: (pieces: Partial<Record<SlotKey, Found>>) => void;
}) {
  const [sets, setSets] = useState<SetWithIcons[] | "error" | null>(null);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let live = true;
    api
      .sets(region)
      .then((s) => live && setSets(s))
      .catch(() => live && setSets("error"));
    return () => {
      live = false;
    };
  }, [region, tries]);

  if (sets === null) return <p className="tm-serif px-2 py-6 text-center text-sm text-[var(--tm-dim)]">{t.setsLoading}</p>;
  if (sets === "error")
    return (
      <div className="px-2 py-6 text-center text-sm">
        <p>{t.error}</p>
        <button
          type="button"
          className="tm-btn-quiet mt-3"
          onClick={() => {
            setSets(null);
            setTries((n) => n + 1);
          }}
        >
          {t.retry}
        </button>
      </div>
    );

  const fit = setsFor(sets as ArmorSet[], cls, level, cap) as SetWithIcons[];
  return (
    <>
      <p className="px-2 pt-1 pb-2 text-xs text-[var(--tm-dim)]">{t.setsLede}</p>
      {fit.length === 0 ? <p className="px-2 py-6 text-center text-sm text-[var(--tm-dim)]">{t.noSets}</p> : null}
      <ul className="grid gap-1">
        {fit.map((s) => {
          const slots = setSlots(s as ArmorSet) as Partial<Record<SlotKey, Found>>;
          const wearable = Object.fromEntries(Object.entries(slots).filter(([k]) => usable(k as SlotKey))) as Partial<Record<SlotKey, Found>>;
          const list = Object.values(wearable) as Found[];
          const best = list.reduce((q, p) => (p.quality === "EPIC" ? "EPIC" : q === "EPIC" ? q : p.quality === "RARE" ? "RARE" : q), list[0]?.quality);
          return (
            <li key={s.id}>
              <button type="button" onClick={() => onWear(wearable)} className="w-full rounded-[4px] border border-transparent p-1.5 text-left hover:border-[#3a3022]">
                <span className="flex items-baseline gap-2">
                  <span className="tm-serif min-w-0 flex-1 text-[15px] break-words" style={{ color: qualityColor(best) }}>
                    {s.name}
                  </span>
                  <span className="shrink-0 text-[11px] text-[var(--tm-dim)]">
                    {[t.level(setLevel(s as ArmorSet)), t.pieces(list.length)].join(" · ")}
                  </span>
                </span>
                <span className="mt-1 flex flex-wrap gap-1">
                  {list.map((p) => (
                    <ItemIcon key={p.id} src={p.icon} quality={p.quality} size={30} />
                  ))}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/**
 * Every filter in one sheet, over the list: slides up from the bottom of the
 * browser on a phone and sits in the browser's column on a wide screen. Each
 * change shows at once behind it, and the button says how many looks are left.
 */
function FilterPanel({
  view,
  kinds,
  chosenKinds,
  onKinds,
  caps,
  soon,
  filters,
  set,
  hiddenCount,
  count,
  onReset,
  onClose,
}: {
  view: "looks" | "sets";
  kinds: { key: string; label: string }[];
  chosenKinds: string[];
  onKinds: (keys: string[]) => void;
  caps: readonly Filters["cap"][];
  soon: number;
  filters: Filters;
  set: (patch: Partial<Filters>) => void;
  hiddenCount: number;
  count: number | null;
  onReset: () => void;
  onClose: () => void;
}) {
  const g = t.filterGroups;
  const looks = view === "looks";
  const toggleQuality = (q: string) =>
    set({ qualities: filters.qualities.includes(q) ? filters.qualities.filter((x) => x !== q) : [...filters.qualities, q] });

  return (
    // From the wide layout up the sheet hangs from the top, under its button.
    <div className="absolute inset-0 z-20 flex flex-col justify-end lg:justify-start">
      <button type="button" aria-label={t.close} onClick={onClose} className="absolute inset-0 bg-black/60" />
      <div role="dialog" aria-modal="true" aria-label={t.filters} className="tm-sheet relative flex max-h-[85%] flex-col lg:max-h-[min(85%,calc(100dvh-9rem))]">
        <header className="flex items-center gap-2 border-b border-[#2a2216] px-4 py-3">
          <h3 className="tm-title flex-1 text-lg">{t.filters}</h3>
          <button type="button" onClick={onReset} className="tm-btn-quiet min-h-9 px-3 text-sm">
            {t.reset}
          </button>
          <button type="button" onClick={onClose} aria-label={t.close} className="tm-btn-quiet min-h-9 w-9 px-0">
            <Icon d={CLOSE} />
          </button>
        </header>

        <div className="grid min-h-0 gap-4 overflow-y-auto overscroll-contain px-4 py-4">
          {looks && kinds.length > 1 ? (
            <Group label={g.type}>
              {kinds.map((k) => {
                const on = chosenKinds.includes(k.key);
                return (
                  <button
                    key={k.key}
                    type="button"
                    aria-pressed={on}
                    className="tm-chip"
                    onClick={() => {
                      const next = on ? chosenKinds.filter((x) => x !== k.key) : [...chosenKinds, k.key];
                      onKinds(next.length ? next : [k.key]);
                    }}
                  >
                    {k.label}
                  </button>
                );
              })}
            </Group>
          ) : null}

          <Group label={g.level}>
            {caps.map((cap) => (
              <button key={cap} type="button" aria-pressed={filters.cap === cap} className="tm-chip" onClick={() => set({ cap })}>
                {cap === "soon" ? t.caps.soon(soon) : t.caps[cap]}
              </button>
            ))}
          </Group>

          {looks ? (
            <>
              <Group label={g.quality}>
                <button type="button" aria-pressed={!filters.qualities.length} className="tm-chip" onClick={() => set({ qualities: [] })}>
                  {t.anyQuality}
                </button>
                {QUALITIES.map((q) => (
                  <button
                    key={q}
                    type="button"
                    aria-pressed={filters.qualities.includes(q)}
                    className="tm-chip"
                    style={{ color: QUALITY_COLORS[q] }}
                    onClick={() => toggleQuality(q)}
                  >
                    {t.qualities[q]}
                  </button>
                ))}
              </Group>

              <Group label={g.order}>
                {(Object.keys(t.sorts) as SortBy[]).map((s) => (
                  <button key={s} type="button" aria-pressed={filters.sort === s} className="tm-chip" onClick={() => set({ sort: s })}>
                    {t.sorts[s]}
                  </button>
                ))}
              </Group>

              <Group label={g.name}>
                <input
                  value={filters.text}
                  onChange={(e) => set({ text: e.target.value })}
                  placeholder={t.search}
                  aria-label={t.search}
                  enterKeyHint="search"
                  className="tm-input min-h-10 text-base"
                />
              </Group>

              <Group label={g.show}>
                <button type="button" aria-pressed={filters.favouritesOnly} className="tm-chip" onClick={() => set({ favouritesOnly: !filters.favouritesOnly })}>
                  <Icon d={STAR} size={13} />
                  {t.favourites}
                </button>
                <button type="button" aria-pressed={filters.showHidden} className="tm-chip" onClick={() => set({ showHidden: !filters.showHidden })}>
                  <Icon d={EYE_OFF} size={13} />
                  {t.hidden(hiddenCount)}
                </button>
              </Group>
            </>
          ) : null}
        </div>

        <footer className="border-t border-[#2a2216] px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button type="button" onClick={onClose} className="tm-btn min-h-11 w-full">
            {looks ? t.apply(count) : t.applySets}
          </button>
        </footer>
      </div>
    </div>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-[11px] tracking-wider text-[var(--tm-dim)] uppercase">{label}</legend>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </fieldset>
  );
}
