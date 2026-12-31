"use client";

import { useActionState, useState } from "react";
import { covered as copy } from "@/content/covered";
import { addChipsAction, type FormState } from "@/app/covered/actions";
import { chips } from "@/lib/covered/lines";
import { cleanAddedChips, MAX_ADDED_AT_ONCE } from "@/lib/covered/rules";

/**
 * Gives every player in the league the same number of chips. It cannot be
 * taken back, so the button first says what will happen and asks once more.
 */
export function AddChipsForm({ code, players }: { code: string; players: number }) {
  const t = copy.addChips;
  const [raw, setRaw] = useState("");
  const [asking, setAsking] = useState(false);
  const [state, action, pending] = useActionState(async (prev: FormState, form: FormData) => {
    const next = await addChipsAction(prev, form);
    setAsking(false);
    if (next?.ok) setRaw("");
    return next;
  }, null);
  const amount = cleanAddedChips(raw);
  const bad = raw.trim() !== "" && amount === null;

  return (
    <form
      action={action}
      onSubmit={(e) => {
        // Enter in the box asks first, the same as the button.
        if (asking && amount) return;
        e.preventDefault();
        if (amount) setAsking(true);
      }}
      className="space-y-3"
    >
      <input type="hidden" name="league" value={code} />
      <input type="hidden" name="amount" value={amount ?? ""} />
      {asking && amount ? (
        <>
          <p role="status" className="font-bold">
            {t.confirm(chips(amount), players)}
          </p>
          <div className="flex flex-wrap gap-2">
            <button disabled={pending} className="cv-btn">
              {t.yes(chips(amount))}
            </button>
            <button type="button" disabled={pending} onClick={() => setAsking(false)} className="cv-btn-ghost">
              {t.cancel}
            </button>
          </div>
        </>
      ) : (
        <>
          <label className="block">
            <span className="cv-label">{t.amount}</span>
            <input
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              inputMode="numeric"
              autoComplete="off"
              placeholder={t.placeholder}
              aria-invalid={bad}
              className="cv-input cv-num mt-2"
            />
          </label>
          {bad && <p className="text-sm text-[var(--cv-loss)]">{t.bad(chips(MAX_ADDED_AT_ONCE))}</p>}
          <button disabled={!amount} className="cv-btn disabled:opacity-50">
            {amount ? t.add(chips(amount)) : t.addEmpty}
          </button>
          {state?.ok && state.added && raw === "" && (
            <p role="status" className="text-sm text-[var(--cv-win)]">
              {t.done(chips(state.added))}
            </p>
          )}
          {state?.error && (
            <p role="alert" className="text-sm text-[var(--cv-loss)]">
              {state.error === "limit" ? t.limit : t.failed}
            </p>
          )}
        </>
      )}
    </form>
  );
}
