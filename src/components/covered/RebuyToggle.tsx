"use client";

import { useState } from "react";
import { covered as copy } from "@/content/covered";

/**
 * The league's rebuy switch, a real checkbox drawn as a switch. The words
 * under it change with it, so what On and Off mean is never a guess.
 */
export function RebuyToggle({ initial, disabled = false }: { initial: boolean; disabled?: boolean }) {
  const [on, setOn] = useState(initial);
  const t = copy.rebuy;
  return (
    <label className={`flex items-start gap-3 ${disabled ? "cursor-default" : "cursor-pointer"}`}>
      <input
        type="checkbox"
        name="rebuys"
        value="on"
        checked={on}
        disabled={disabled}
        onChange={(e) => setOn(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full border transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--cv-gold)] ${
          on ? "border-[var(--cv-gold)] bg-[var(--cv-gold)]" : "border-[var(--cv-line)] bg-[var(--cv-glass)]"
        } ${disabled ? "opacity-60" : ""}`}
      >
        <span
          className={`absolute top-1/2 h-5 w-5 -translate-y-1/2 rounded-full transition-[left] ${
            on ? "left-[calc(100%-1.5rem)] bg-[var(--cv-ink)]" : "left-1 bg-[var(--cv-dim)]"
          }`}
        />
      </span>
      <span className="min-w-0">
        <span className="block font-bold">
          {t.label}: {on ? copy.settings.rebuysOn : copy.settings.rebuysOff}
        </span>
        <span className="mt-0.5 block text-sm text-[var(--cv-dim)]">{on ? t.on : t.off}</span>
      </span>
    </label>
  );
}
