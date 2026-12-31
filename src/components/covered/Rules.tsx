"use client";

import { useEffect, useState } from "react";
import { covered as copy } from "@/content/covered";
import { chips } from "@/lib/covered/lines";
import { Book, Lock } from "./Icons";

type LeagueRules = { startingChips: number; addedChips: number };

/** The rules as short bullets, kickoff first. The same list in the sheet and on the settings page. */
export function RulesList({ startingChips, addedChips }: LeagueRules) {
  const t = copy.rules;
  return (
    <ul className="space-y-2.5 text-[0.9375rem] leading-snug">
      <li className="cv-rule-key grid grid-cols-[1.25rem_1fr] gap-2 rounded-lg p-2.5">
        <Lock size={16} className="mt-0.5 text-[var(--cv-loss)]" />
        <span>
          <b className="font-extrabold">{t.kickoff.lead}</b> {t.kickoff.text}
        </span>
      </li>
      {t.list(chips(startingChips), addedChips > 0 ? chips(addedChips) : null).map((line) => (
        <li key={line} className="grid grid-cols-[1.25rem_1fr] gap-2 px-2.5">
          <span aria-hidden="true" className="mt-[0.45rem] h-1.5 w-1.5 bg-[var(--cv-text)]" />
          <span>{line}</span>
        </li>
      ))}
    </ul>
  );
}

/** A Rules button that opens the list as a sheet from the bottom, like the bet slip. */
export function RulesButton(props: LeagueRules) {
  const t = copy.rules;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open]);

  return (
    <>
      {/* The word gives way to the book on the narrowest phones, so the league's name keeps its room. */}
      <button onClick={() => setOpen(true)} className="cv-btn-ghost px-3 sm:px-4" aria-label={t.button}>
        <Book size={15} />
        <span className="max-[359px]:hidden">{t.button}</span>
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={t.title}>
          <button aria-label={t.close} className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <div className="cv-panel relative max-h-[94dvh] w-full max-w-md overflow-y-auto rounded-t-[1.5rem] rounded-b-none px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-[1.5rem] sm:px-5 sm:pt-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="cv-wide text-xl uppercase">{t.title}</h2>
              <button onClick={() => setOpen(false)} className="cv-icon-btn" aria-label={t.close}>
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            <RulesList {...props} />
          </div>
        </div>
      )}
    </>
  );
}
