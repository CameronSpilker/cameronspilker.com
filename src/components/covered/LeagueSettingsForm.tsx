"use client";

import { useActionState } from "react";
import { covered as copy } from "@/content/covered";
import { saveLeagueSettingsAction } from "@/app/covered/actions";

/** The league's name, for its maker to change. */
export function LeagueSettingsForm({ code, name }: { code: string; name: string }) {
  const t = copy.settings;
  const [state, action, pending] = useActionState(saveLeagueSettingsAction, null);
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="league" value={code} />
      <label className="block">
        <span className="cv-label">{t.name}</span>
        <input name="name" required minLength={2} maxLength={40} defaultValue={name} className="cv-input mt-2" />
        {state?.error === "name" && <span className="mt-1 block text-sm text-[var(--cv-loss)]">{t.nameBad}</span>}
      </label>
      <div className="flex items-center gap-3">
        <button disabled={pending} className="cv-btn">
          {t.save}
        </button>
        {state?.ok && !pending && (
          <span role="status" className="text-sm text-[var(--cv-win)]">
            {t.saved}
          </span>
        )}
      </div>
    </form>
  );
}
