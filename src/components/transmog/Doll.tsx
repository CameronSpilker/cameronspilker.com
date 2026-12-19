"use client";

import { PAPER_DOLL, SLOTS, type SlotKey } from "@/lib/transmog/data";
import { renderSrc } from "@/lib/transmog/blizzard";
import type { Pieces } from "@/lib/transmog/outfits";
import { transmog as copy } from "@/content/transmog";
import { ItemIcon } from "./ItemIcon";

const label = (key: SlotKey) => SLOTS.find((s) => s.key === key)?.label ?? key;

/** One equipment slot: the piece's icon in a dark well, or the well alone. */
export function SlotButton({
  slot,
  pieces,
  quality,
  active,
  usable,
  size,
  onPick,
}: {
  slot: SlotKey;
  pieces: Pieces;
  quality: (id: number) => string | undefined;
  active: boolean;
  usable: boolean;
  size: number | string;
  onPick: (slot: SlotKey) => void;
}) {
  const p = pieces[slot];
  const name = p ? (p.name ?? `#${p.id}`) : usable ? copy.doll.empty : copy.doll.noSlot;
  return (
    <button
      type="button"
      disabled={!usable && !p}
      aria-current={active}
      aria-label={`${label(slot)}: ${name}`}
      title={`${label(slot)}: ${name}`}
      onClick={() => onPick(slot)}
      className="tm-slot"
      style={{ width: size, height: size }}
    >
      {p ? (
        <span className="absolute inset-[2px]">
          <ItemIcon src={p.icon} quality={quality(p.id)} size="100%" />
        </span>
      ) : (
        <span className="tm-serif absolute inset-0 grid place-items-center overflow-hidden px-px text-center text-[7.5px] leading-tight tracking-tight text-[#6b5a36] uppercase">
          {label(slot)}
        </span>
      )}
    </button>
  );
}

/** A stand-in figure for a character built from scratch, which has no picture. */
function Figure() {
  return (
    <svg viewBox="0 0 120 220" className="h-[78%] w-auto opacity-40" aria-hidden="true">
      <g fill="none" stroke="var(--tm-edge-hi)" strokeWidth="2" strokeLinejoin="round">
        <circle cx="60" cy="26" r="16" />
        <path d="M38 52h44l10 18 6 52-12 2-6-40v48l6 74H72l-8-62h-8l-8 62H34l6-74V84l-6 40-12-2 6-52z" />
      </g>
    </svg>
  );
}

/** The middle without 3D: Blizzard's picture of a looked up character, else an outline. */
export function Still({ render }: { render?: string }) {
  const picture = renderSrc(render);
  return picture ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={picture} alt="" className="absolute inset-0 h-full w-full scale-[1.2] object-contain object-[50%_40%]" />
  ) : (
    <div className="absolute inset-0 grid place-items-center">
      <Figure />
    </div>
  );
}

/**
 * The character pane: armor down the left and right of the character, weapons
 * underneath, as in the game. The middle is the outfit in 3D (`Preview`),
 * or Blizzard's picture of the character when there is no 3D to show.
 */
export function Doll({
  pieces,
  quality,
  active,
  usable,
  render,
  stage,
  onPick,
  children,
}: {
  pieces: Pieces;
  quality: (id: number) => string | undefined;
  active: SlotKey | null;
  usable: (slot: SlotKey) => boolean;
  render?: string;
  /** What fills the middle: the 3D preview. Without it, the picture or an outline. */
  stage?: React.ReactNode;
  onPick: (slot: SlotKey) => void;
  /** Laid over the foot of the picture: the Wowhead button. */
  children?: React.ReactNode;
}) {
  const size = "clamp(40px, 12.2vw, 54px)";
  const slot = (key: SlotKey) => (
    <SlotButton key={key} slot={key} pieces={pieces} quality={quality} active={active === key} usable={usable(key)} size={size} onPick={onPick} />
  );
  const picture = renderSrc(render);
  return (
    <div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-2">
        <div className="flex flex-col gap-1.5">{PAPER_DOLL.left.map(slot)}</div>
        <figure className="relative overflow-hidden rounded-[4px] border border-[#2a2216] bg-[radial-gradient(ellipse_at_50%_35%,#2b2417_0%,#0d0b08_70%)] shadow-[inset_0_0_30px_#000]">
          {stage ?? <Still render={render} />}
          <figcaption className="tm-serif absolute inset-x-0 top-1.5 text-center text-[10px] tracking-wider text-[var(--tm-dim)] uppercase [text-shadow:0_1px_2px_#000]">
            {!stage && picture ? copy.doll.inGame : null}
          </figcaption>
          {children ? <div className="absolute inset-x-2 bottom-2">{children}</div> : null}
        </figure>
        <div className="flex flex-col gap-1.5">{PAPER_DOLL.right.map(slot)}</div>
      </div>
      <div className="mt-2 flex justify-center gap-1.5">{PAPER_DOLL.bottom.map(slot)}</div>
    </div>
  );
}

/** Every slot in one scrolling row, for switching slots while browsing on a phone. */
export function SlotStrip({
  pieces,
  quality,
  active,
  usable,
  onPick,
}: {
  pieces: Pieces;
  quality: (id: number) => string | undefined;
  active: SlotKey | null;
  usable: (slot: SlotKey) => boolean;
  onPick: (slot: SlotKey) => void;
}) {
  const order = [...PAPER_DOLL.left, ...PAPER_DOLL.right, ...PAPER_DOLL.bottom].filter((k) => usable(k) || pieces[k]);
  return (
    <div className="tm-scroll-x flex gap-1.5 px-3 py-2">
      {order.map((key) => (
        <SlotButton key={key} slot={key} pieces={pieces} quality={quality} active={active === key} usable={usable(key)} size={40} onPick={onPick} />
      ))}
    </div>
  );
}
