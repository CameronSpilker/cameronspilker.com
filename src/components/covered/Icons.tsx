/**
 * Covered's small icons, drawn here rather than borrowed from a font's
 * symbols, so they look the same on every phone and match the tab bar's line
 * weight. Each takes the text colour and sits on the text's baseline. They are
 * decoration: the word beside each one carries the meaning.
 */
import type { SVGProps } from "react";

type Props = { size?: number; className?: string };

function Glyph({ size = 14, className = "", children, ...rest }: Props & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`inline-block shrink-0 align-[-0.125em] ${className}`}
      {...rest}
    >
      {children}
    </svg>
  );
}

/** Points on to the next thing: a link, or a stake to what it pays. */
export function ArrowRight(p: Props) {
  return (
    <Glyph {...p}>
      <path d="M3 8h10M9 4l4 4-4 4" />
    </Glyph>
  );
}

export function ArrowLeft(p: Props) {
  return (
    <Glyph {...p}>
      <path d="M13 8H3M7 4L3 8l4 4" />
    </Glyph>
  );
}

export function ArrowUp(p: Props) {
  return (
    <Glyph {...p}>
      <path d="M8 13V3M4 7l4-4 4 4" />
    </Glyph>
  );
}

/** Take back and undo: a hooked arrow turning back on itself. */
export function Undo(p: Props) {
  return (
    <Glyph {...p}>
      <path d="M6 3L3 6l3 3" />
      <path d="M3 6h6.5a3.5 3.5 0 0 1 0 7H7" />
    </Glyph>
  );
}

export function Check(p: Props) {
  return (
    <Glyph {...p} strokeWidth={2.5}>
      <path d="M3 8.5l3.25 3.25L13 4.5" />
    </Glyph>
  );
}

export function Cross(p: Props) {
  return (
    <Glyph {...p} strokeWidth={2.5}>
      <path d="M4 4l8 8M12 4l-8 8" />
    </Glyph>
  );
}

/** Up or down on the season: a solid triangle, flat like the chips. */
export function Trend({ dir, ...p }: Props & { dir: "up" | "down" | "even" }) {
  return (
    <Glyph {...p} stroke="none" fill="currentColor">
      {dir === "up" && <path d="M8 3l6 9H2z" />}
      {dir === "down" && <path d="M8 13L2 4h12z" />}
      {dir === "even" && <path d="M3 5.5h10v2H3zM3 9.5h10v2H3z" />}
    </Glyph>
  );
}

/** Chips riding on games: one chip seen from above. */
export function InPlay(p: Props) {
  return (
    <Glyph {...p} strokeWidth={1.75}>
      <circle cx="8" cy="8" r="6" />
      <circle cx="8" cy="8" r="2.5" fill="currentColor" stroke="none" />
      <path d="M8 2v2M8 12v2M2 8h2M12 8h2" />
    </Glyph>
  );
}

/** Opens a list: the league switcher. */
export function ChevronDown(p: Props) {
  return (
    <Glyph {...p}>
      <path d="M4 6l4 4 4-4" />
    </Glyph>
  );
}

/** League settings: three sliders. */
export function Sliders(p: Props) {
  return (
    <Glyph {...p}>
      <path d="M2.5 4h11M2.5 8h11M2.5 12h11" strokeWidth={1.6} />
      <circle cx="5.5" cy="4" r="1.6" fill="currentColor" />
      <circle cx="10.5" cy="8" r="1.6" fill="currentColor" />
      <circle cx="7" cy="12" r="1.6" fill="currentColor" />
    </Glyph>
  );
}

export function Plus(p: Props) {
  return (
    <Glyph {...p}>
      <path d="M8 3v10M3 8h10" />
    </Glyph>
  );
}

/** Time left before kickoff. */
export function Clock(p: Props) {
  return (
    <Glyph {...p} strokeWidth={1.75}>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M8 4.75V8l2.25 1.5" />
    </Glyph>
  );
}

/** Betting on a game is locked: it kicked off. */
export function Lock(p: Props) {
  return (
    <Glyph {...p} strokeWidth={1.75}>
      <rect x="3" y="7" width="10" height="7" rx="1" fill="currentColor" />
      <path d="M5.25 7V5a2.75 2.75 0 0 1 5.5 0v2" />
    </Glyph>
  );
}

/** The rules: a small book. */
export function Book(p: Props) {
  return (
    <Glyph {...p} strokeWidth={1.6}>
      <path d="M3 2.5h7.5a2 2 0 0 1 2 2v9H5a2 2 0 0 1-2-2z" />
      <path d="M5.75 6h4M5.75 8.75h4" />
    </Glyph>
  );
}
