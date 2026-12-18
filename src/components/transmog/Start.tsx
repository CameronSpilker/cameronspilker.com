"use client";

import { useEffect, useState } from "react";
import { CLASSES, MAX_LEVEL, RACES, REGIONS, isRegion, type Gender, type Region } from "@/lib/transmog/data";
import type { Look } from "@/lib/transmog/outfits";
import { clampLevel } from "@/lib/transmog/query";
import { transmog as copy } from "@/content/transmog";
import { api, ApiError, type CharacterResult } from "./client";

const field =
  "mt-1.5 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-base text-bright outline-none focus:border-accent";
const label = "block text-sm font-semibold text-bright";

export function Start({
  onCharacter,
  onScratch,
}: {
  onCharacter: (region: Region, character: CharacterResult) => void;
  onScratch: (look: Look) => void;
}) {
  const [tab, setTab] = useState<"character" | "scratch">("character");

  return (
    <div className="glass rounded-[28px] p-5 sm:p-7">
      <div role="tablist" className="grid grid-cols-2 gap-1 rounded-full border border-line bg-surface p-1">
        {(["character", "scratch"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`rounded-full px-3 py-2 text-sm font-semibold transition-colors ${
              tab === t ? "bg-accent text-ink" : "text-body hover:text-bright"
            }`}
          >
            {copy.start.tabs[t]}
          </button>
        ))}
      </div>
      <div className="mt-6">{tab === "character" ? <Lookup onCharacter={onCharacter} /> : <Scratch onScratch={onScratch} />}</div>
    </div>
  );
}

function Lookup({ onCharacter }: { onCharacter: (region: Region, character: CharacterResult) => void }) {
  const [region, setRegion] = useState<Region>("us");
  const [realm, setRealm] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [realms, setRealms] = useState<{ name: string; slug: string }[]>([]);

  useEffect(() => {
    let live = true;
    api
      .realms(region)
      .then((r) => live && setRealms(r))
      .catch(() => live && setRealms([]));
    return () => {
      live = false;
    };
  }, [region]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    // A realm picked from the list is matched by name; anything else is slugged on the server.
    const slug = realms.find((r) => r.name.toLowerCase() === realm.trim().toLowerCase())?.slug ?? realm;
    try {
      onCharacter(region, await api.character(region, slug, name));
    } catch (err) {
      const code = err instanceof ApiError ? err.message : "other";
      const errors = copy.start.errors as Record<string, string>;
      setError(errors[code] ?? errors.other);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-[8rem_1fr_1fr]">
      <label className={label}>
        {copy.start.region}
        <select
          className={field}
          value={region}
          onChange={(e) => isRegion(e.target.value) && setRegion(e.target.value)}
        >
          {REGIONS.map((r) => (
            <option key={r} value={r}>
              {copy.start.regions[r]}
            </option>
          ))}
        </select>
      </label>
      <label className={label}>
        {copy.start.realm}
        <input
          className={field}
          list="transmog-realms"
          value={realm}
          onChange={(e) => setRealm(e.target.value)}
          placeholder={copy.start.realmPlaceholder}
          autoComplete="off"
          required
        />
        <datalist id="transmog-realms">
          {realms.map((r) => (
            <option key={r.slug} value={r.name} />
          ))}
        </datalist>
      </label>
      <label className={label}>
        {copy.start.name}
        <input
          className={field}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={copy.start.namePlaceholder}
          autoComplete="off"
          autoCapitalize="words"
          maxLength={12}
          required
        />
      </label>
      <div className="sm:col-span-3">
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-full bg-accent px-5 py-3 text-base font-bold text-ink transition-opacity disabled:opacity-60 sm:w-auto"
        >
          {busy ? copy.start.loading : copy.start.load}
        </button>
        {error ? (
          <p role="alert" className="mt-3 text-sm font-semibold text-bright">
            {error}
          </p>
        ) : null}
        <p className="mt-3 text-sm">{copy.start.note}</p>
      </div>
    </form>
  );
}

function Scratch({ onScratch }: { onScratch: (look: Look) => void }) {
  const [classId, setClassId] = useState(CLASSES[0].id);
  const [raceId, setRaceId] = useState(RACES[0].id);
  const [gender, setGender] = useState<Gender>("male");
  const [level, setLevel] = useState(MAX_LEVEL);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onScratch({ classId, raceId, gender, level: clampLevel(level) });
      }}
      className="grid gap-4 sm:grid-cols-2"
    >
      <label className={label}>
        {copy.start.cls}
        <select className={field} value={classId} onChange={(e) => setClassId(Number(e.target.value))}>
          {CLASSES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label className={label}>
        {copy.start.race}
        <select className={field} value={raceId} onChange={(e) => setRaceId(Number(e.target.value))}>
          {RACES.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend className={label}>{copy.start.gender}</legend>
        <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-xl border border-line bg-surface p-1">
          {(["male", "female"] as const).map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={gender === g}
              onClick={() => setGender(g)}
              className={`rounded-lg px-3 py-2 text-sm font-semibold ${gender === g ? "bg-accent text-ink" : "text-body"}`}
            >
              {copy.start.genders[g]}
            </button>
          ))}
        </div>
      </fieldset>
      <label className={label}>
        {copy.start.level}
        <input
          className={field}
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_LEVEL}
          value={level}
          onChange={(e) => setLevel(Number(e.target.value))}
        />
        <span className="mt-1.5 block text-xs font-normal text-body">{copy.start.levelHint}</span>
      </label>
      <div className="sm:col-span-2">
        <button type="submit" className="w-full rounded-full bg-accent px-5 py-3 text-base font-bold text-ink sm:w-auto">
          {copy.start.begin}
        </button>
      </div>
    </form>
  );
}
