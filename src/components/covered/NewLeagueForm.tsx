"use client";

import { useActionState, useState } from "react";
import { covered as copy } from "@/content/covered";
import { chips } from "@/lib/covered/lines";
import { DEFAULT_STARTING_CHIPS, STARTING_CHIPS } from "@/lib/covered/rules";
import { createLeagueAction } from "@/app/covered/actions";
import { Chip3D, type ChipColor } from "./Chips";
import { RebuyToggle } from "./RebuyToggle";

const COLORS: ChipColor[] = ["gold", "c250", "c100"];

type SlateOption = { key: string; label: string; note: string | null; from: string; to: string };

/** "2026-12-18" to "Dec 18", read as a calendar day wherever the reader is. */
function short(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" });
}

export function NewLeagueForm({ slates }: { slates: SlateOption[] }) {
  const t = copy.newLeague;
  const [state, action, pending] = useActionState(createLeagueAction, null);
  const [amount, setAmount] = useState<number>(DEFAULT_STARTING_CHIPS);
  const [slate, setSlate] = useState(slates[0]?.key ?? "");
  return (
    <form action={action} className="mt-6 space-y-6">
      <label className="block">
        <span className="cv-label">{t.name}</span>
        <input name="name" required minLength={2} maxLength={40} placeholder={t.namePlaceholder} className="cv-input mt-2" />
        {state?.error === "name" && <span className="mt-1 block text-sm text-[var(--cv-loss)]">{t.nameBad}</span>}
      </label>

      <fieldset>
        <legend className="cv-label">{t.slate}</legend>
        <div className="mt-2 space-y-2">
          {slates.map((s) => (
            <label key={s.key} data-picked={slate === s.key} className="cv-side flex cursor-pointer items-center justify-between gap-3 p-3">
              <input type="radio" name="slate" value={s.key} checked={slate === s.key} onChange={() => setSlate(s.key)} className="sr-only" />
              <span className="min-w-0">
                <span className="block font-bold">{s.label}</span>
                {s.note && <span className="block text-xs opacity-80">{s.note}</span>}
              </span>
              <span className="cv-num shrink-0 text-xs opacity-80">{t.dates(short(s.from), short(s.to))}</span>
            </label>
          ))}
        </div>
        <p className="mt-2 text-sm text-[var(--cv-dim)]">{t.slateHint}</p>
      </fieldset>

      <fieldset>
        <legend className="cv-label">{t.chips}</legend>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {STARTING_CHIPS.map((n, i) => (
            <label key={n} data-picked={amount === n} className="cv-side flex cursor-pointer flex-col items-center gap-1.5 p-3 text-center">
              <input type="radio" name="chips" value={n} checked={amount === n} onChange={() => setAmount(n)} className="sr-only" />
              <Chip3D color={COLORS[i]} size={40} />
              <span className="cv-wide text-base">{chips(n)}</span>
            </label>
          ))}
        </div>
        <p className="mt-2 text-sm text-[var(--cv-dim)]">{t.chipsHint}</p>
      </fieldset>

      <div>
        <RebuyToggle initial={false} />
        <p className="mt-2 pl-15 text-sm text-[var(--cv-dim)]">{t.rebuyHint}</p>
      </div>

      <button disabled={pending} className="cv-btn w-full py-3">
        {t.create}
      </button>
    </form>
  );
}
