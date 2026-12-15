"use client";

import { useActionState, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { covered as copy } from "@/content/covered";
import type { TeamOption } from "@/lib/covered/espn";
import type { User } from "@/lib/covered/server/auth";
import { saveProfileAction } from "@/app/covered/actions";
import { Avatar } from "./Avatar";

/** 256 pixels square, cropped to the middle, as a JPEG well under the size cap. */
async function squareJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 256, 256);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/jpeg", 0.85));
}

export function ProfileForm({ user, teams, next }: { user: User; teams: TeamOption[]; next: string }) {
  const t = copy.profile;
  const router = useRouter();
  const [state, action, pending] = useActionState(saveProfileAction, null);
  const [team, setTeam] = useState<TeamOption | null>(
    user.favTeamId ? { id: user.favTeamId, name: user.favTeamName ?? "", logo: user.favTeamLogo, color: user.favTeamColor } : null,
  );
  const [query, setQuery] = useState("");
  const [photo, setPhoto] = useState<"idle" | "busy" | "failed">("idle");
  const fileRef = useRef<HTMLInputElement | null>(null);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return teams.filter((x) => x.name.toLowerCase().includes(q)).slice(0, 8);
  }, [query, teams]);

  async function upload(file: File) {
    setPhoto("busy");
    try {
      const blob = await squareJpeg(file);
      const res = await fetch("/covered/api/avatar-upload", { method: "POST", headers: { "content-type": "image/jpeg" }, body: blob });
      if (!res.ok) throw new Error(String(res.status));
      setPhoto("idle");
      router.refresh();
    } catch {
      setPhoto("failed");
    }
  }

  const error =
    state?.error === "taken" ? t.usernameTaken : state?.error === "username" ? t.usernameBad : state?.error === "name" ? t.nameBad : null;

  return (
    <div className="mt-8 space-y-8">
      <div className="flex items-center gap-4">
        <Avatar userId={user.id} avatarAt={user.avatarAt} name={user.displayName} color={team?.color} size={80} />
        <div>
          <p className="cv-label">{t.photo}</p>
          <button type="button" onClick={() => fileRef.current?.click()} disabled={photo === "busy"} className="cv-btn-ghost mt-2">
            {photo === "busy" ? t.uploading : user.avatarAt ? t.changePhoto : t.choosePhoto}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void upload(f);
              e.target.value = "";
            }}
          />
          {photo === "failed" && <p className="mt-2 text-sm text-[var(--cv-loss)]">{t.photoFailed}</p>}
        </div>
      </div>

      <form action={action} className="space-y-6">
        <input type="hidden" name="next" value={next} />
        <label className="block">
          <span className="cv-label">{t.displayName}</span>
          <input name="displayName" defaultValue={user.displayName} required maxLength={40} className="cv-input mt-2" />
        </label>
        <label className="block">
          <span className="cv-label">{t.username}</span>
          <div className="relative mt-2">
            <span className="cv-num pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--cv-dim)]">@</span>
            <input
              name="username"
              defaultValue={user.username ?? ""}
              required
              pattern="[A-Za-z0-9_]{3,20}"
              maxLength={20}
              autoCapitalize="none"
              autoCorrect="off"
              className="cv-input cv-num pl-8"
            />
          </div>
          <span className="mt-1 block text-xs text-[var(--cv-dim)]">{t.usernameHint}</span>
        </label>

        <div>
          <span className="cv-label">{t.team}</span>
          <input type="hidden" name="teamId" value={team?.id ?? ""} />
          <input type="hidden" name="teamName" value={team?.name ?? ""} />
          <input type="hidden" name="teamLogo" value={team?.logo ?? ""} />
          <input type="hidden" name="teamColor" value={team?.color ?? ""} />
          {team && (
            <div
              className="cv-side mt-2 flex items-center gap-3 p-3"
              style={{ ["--team" as string]: team.color ? `#${team.color}` : undefined }}
            >
              {team.logo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={team.logo} alt="" width={32} height={32} className="h-8 w-8 object-contain" />
              )}
              <span className="flex-1 font-bold">{team.name}</span>
              <button type="button" onClick={() => setTeam(null)} className="text-xs text-[var(--cv-dim)] hover:text-[var(--cv-text)]">
                {t.noTeam}
              </button>
            </div>
          )}
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.teamPlaceholder}
            className="cv-input mt-2"
            aria-label={t.team}
          />
          {matches.length > 0 && (
            <ul className="cv-panel mt-1 overflow-hidden p-1">
              {matches.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setTeam(m);
                      setQuery("");
                    }}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-[var(--cv-panel-2)]"
                  >
                    {m.logo && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={m.logo} alt="" width={24} height={24} className="h-6 w-6 object-contain" loading="lazy" />
                    )}
                    {m.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {error && <p className="text-sm text-[var(--cv-loss)]">{error}</p>}
        {state?.ok && <p className="text-sm text-[var(--cv-win)]">{t.saved}</p>}
        <button disabled={pending} className="cv-btn w-full py-3">
          {t.save}
        </button>
      </form>

      <form action="/covered/auth/signout" method="post" className="border-t border-[var(--cv-line)] pt-6">
        <button className="cv-btn-ghost w-full py-3">{t.signOut}</button>
      </form>
    </div>
  );
}
