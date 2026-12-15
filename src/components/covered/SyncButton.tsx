"use client";

import { useActionState } from "react";
import { covered as copy } from "@/content/covered";
import { syncAction } from "@/app/covered/actions";

export function SyncButton() {
  const [state, action, pending] = useActionState(syncAction, null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <button disabled={pending} className="cv-btn">
        {copy.admin.sync}
      </button>
      {state?.ok && <span className="cv-num text-sm text-[var(--cv-dim)]">{copy.admin.synced(state.games ?? 0, state.settled ?? 0)}</span>}
    </form>
  );
}
