"use client";

import { useEffect, useState } from "react";
import { CLASSES, CLASS_COLORS, MAX_LEVEL, RACES, REGIONS, type Gender, type Region } from "@/lib/transmog/data";
import { LAST_CHARACTER_KEY, readLastCharacter, type Look } from "@/lib/transmog/outfits";
import { clampLevel } from "@/lib/transmog/query";
import { transmog as copy } from "@/content/transmog";
import { api, ApiError, type CharacterResult } from "./client";
import { loadViewer } from "./viewer";

const label = "tm-serif block text-sm text-[var(--tm-gold-soft)]";

export function Start({
  onCharacter,
  onScratch,
  problem = null,
}: {
  /** Why the last character could not be opened, as an API error code. */
  problem?: string | null;
  onCharacter: (region: Region, character: CharacterResult) => void;
  onScratch: (look: Look) => void;
}) {
  const [tab, setTab] = useState<"character" | "scratch">("character");

  // The viewer's script is small and always needed; the model waits for a race.
  useEffect(() => {
    loadViewer().catch(() => undefined);
  }, []);

  return (
    <div className="tm-frame mx-auto max-w-2xl">
      <div role="tablist" className="tm-tabs px-2">
        {(["character", "scratch"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className="tm-tab">
            {copy.start.tabs[t]}
          </button>
        ))}
      </div>
      <div className="p-4 sm:p-6">{tab === "character" ? <Lookup onCharacter={onCharacter} problem={problem} /> : <Scratch onScratch={onScratch} />}</div>
    </div>
  );
}

function Choice<T extends string | number>({
  value,
  options,
  onChange,
  cols,
}: {
  value: T;
  options: { value: T; label: string; color?: string }[];
  onChange: (v: T) => void;
  cols: string;
}) {
  return (
    <div className={`mt-1.5 grid gap-1.5 ${cols}`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className="tm-chip justify-center rounded-[4px]"
          style={o.color && value === o.value ? { color: o.color, borderColor: o.color } : o.color ? { color: o.color } : undefined}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const errorText = (code: string) => (copy.start.errors as Record<string, string>)[code] ?? copy.start.errors.other;

function Lookup({ onCharacter, problem }: { onCharacter: (region: Region, character: CharacterResult) => void; problem: string | null }) {
  const [region, setRegion] = useState<Region>("us");
  const [name, setName] = useState("");
  const [surname, setSurname] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(problem ? errorText(problem) : null);
  const [remembered, setRemembered] = useState(false);

  // The last character looked up here fills the form, read after hydration.
  useEffect(() => {
    let last = null;
    try {
      last = readLastCharacter(localStorage.getItem(LAST_CHARACTER_KEY));
    } catch {
      // Storage blocked: start empty.
    }
    if (!last) return;
    /* eslint-disable react-hooks/set-state-in-effect -- reading storage after hydration */
    setRegion(last.region);
    setName(last.name);
    setSurname(last.surname);
    setRemembered(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  function forget() {
    try {
      localStorage.removeItem(LAST_CHARACTER_KEY);
    } catch {
      // Nothing kept to forget.
    }
    setName("");
    setSurname("");
    setRemembered(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const found = await api.character(region, name, surname);
      try {
        localStorage.setItem(LAST_CHARACTER_KEY, JSON.stringify({ region, name: name.trim(), surname: surname.trim(), raceId: found.raceId }));
      } catch {
        // Not remembered this time.
      }
      onCharacter(region, found);
    } catch (err) {
      setError(errorText(err instanceof ApiError ? err.message : "other"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <fieldset>
        <legend className={label}>{copy.start.region}</legend>
        <Choice value={region} onChange={setRegion} cols="grid-cols-2" options={REGIONS.map((r) => ({ value: r, label: copy.start.regions[r] }))} />
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>
          {copy.start.name}
          <input
            className="tm-input mt-1.5"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={copy.start.namePlaceholder}
            autoComplete="off"
            autoCapitalize="words"
            maxLength={12}
            required
          />
        </label>
        <label className={label}>
          {copy.start.surname}
          <input
            className="tm-input mt-1.5"
            value={surname}
            onChange={(e) => setSurname(e.target.value)}
            placeholder={copy.start.surnamePlaceholder}
            autoComplete="off"
            autoCapitalize="words"
            maxLength={24}
            required
          />
        </label>
      </div>
      <div>
        <button type="submit" disabled={busy} className="tm-btn w-full sm:w-auto">
          {busy ? copy.start.loading : copy.start.load}
        </button>
        {error ? (
          <p role="alert" className="mt-3 text-sm font-semibold text-[#ff6b6b]">
            {error}
          </p>
        ) : null}
        {remembered ? (
          <p className="mt-3 text-sm text-[var(--tm-dim)]">
            {copy.start.remembered}{" "}
            <button type="button" onClick={forget} className="text-[var(--tm-gold-soft)] underline underline-offset-2">
              {copy.start.forget}
            </button>
          </p>
        ) : null}
        <p className="mt-3 text-sm text-[var(--tm-dim)]">{copy.start.note}</p>
      </div>
    </form>
  );
}

function Scratch({ onScratch }: { onScratch: (look: Look) => void }) {
  const [classId, setClassId] = useState(CLASSES[1].id);
  const [raceId, setRaceId] = useState(RACES[0].id);
  const [gender, setGender] = useState<Gender>("male");
  const [level, setLevel] = useState(MAX_LEVEL);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onScratch({ classId, raceId, gender, level: clampLevel(level) });
      }}
      className="grid gap-5"
    >
      <fieldset>
        <legend className={label}>{copy.start.cls}</legend>
        <Choice
          value={classId}
          onChange={setClassId}
          cols="grid-cols-3"
          options={CLASSES.map((c) => ({ value: c.id, label: c.name, color: CLASS_COLORS[c.id] }))}
        />
      </fieldset>
      <fieldset>
        <legend className={label}>{copy.start.race}</legend>
        <Choice value={raceId} onChange={setRaceId} cols="grid-cols-2 sm:grid-cols-4" options={RACES.map((r) => ({ value: r.id, label: r.name }))} />
      </fieldset>
      <div className="grid gap-5 sm:grid-cols-2">
        <fieldset>
          <legend className={label}>{copy.start.gender}</legend>
          <Choice
            value={gender}
            onChange={setGender}
            cols="grid-cols-2"
            options={(["male", "female"] as const).map((g) => ({ value: g, label: copy.start.genders[g] }))}
          />
        </fieldset>
        <label className={label}>
          <span className="flex items-baseline justify-between">
            {copy.start.level}
            <span className="tm-title text-2xl">{level}</span>
          </span>
          <input
            type="range"
            min={1}
            max={MAX_LEVEL}
            value={level}
            onChange={(e) => setLevel(Number(e.target.value))}
            className="mt-2 w-full accent-[var(--tm-gold)]"
          />
          <span className="mt-1 block font-sans text-xs text-[var(--tm-dim)]">{copy.start.levelHint}</span>
        </label>
      </div>
      <button type="submit" className="tm-btn w-full sm:w-auto sm:justify-self-start">
        {copy.start.begin}
      </button>
    </form>
  );
}
