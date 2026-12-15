"use client";

import { useActionState, useState } from "react";
import { covered as copy } from "@/content/covered";
import { chips } from "@/lib/covered/lines";
import { DEFAULT_STARTING_CHIPS, STARTING_CHIPS } from "@/lib/covered/rules";
import { SLATES } from "@/lib/covered/slates";
import { createLeagueAction } from "@/app/covered/actions";
import { Chip3D, type ChipColor } from "./Chips";

const COLORS: ChipColor[] = ["gold", "purple", "big"];

export function NewLeagueForm() {
  const t = copy.newLeague;
  const [state, action, pending] = useActionState(createLeagueAction, null);
  const [amount, setAmount] = useState<number>(DEFAULT_STARTING_CHIPS);
  return (
    <form action={action} className="mt-6 space-y-6">
      <label className="block">
        <span className="cv-label">{t.name}</span>
        <input name="name" required minLength={2} maxLength={40} placeholder={t.namePlaceholder} className="cv-input mt-2" />
        {state?.error === "name" && <span className="mt-1 block text-sm text-[var(--cv-loss)]">{t.nameBad}</span>}
      </label>

      <label className="block">
        <span className="cv-label">{t.slate}</span>
        <select name="slate" className="cv-input mt-2">
          {SLATES.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
      </label>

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

      <button disabled={pending} className="cv-btn w-full py-3">
        {t.create}
      </button>
    </form>
  );
}
