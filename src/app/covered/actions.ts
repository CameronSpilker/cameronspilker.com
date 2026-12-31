"use server";

/**
 * Every change a person makes in Covered. Each action checks who is signed in
 * and what they belong to itself, never trusting what the page sent.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/covered/server/auth";
import { freshen, settleFinished, syncAll } from "@/lib/covered/server/sync";
import {
  CoveredError,
  addChips,
  canManage,
  cancelBet,
  createLeague,
  joinLeague,
  leagueForMember,
  markToured,
  placeBet,
  renameLeague,
  saveProfile,
  setManualLine,
  setManualResult,
} from "@/lib/covered/server/store";
import { checkStake, cleanAddedChips, cleanStartingChips, cleanText, cleanUsername } from "@/lib/covered/rules";
import { openSlates, SLATES } from "@/lib/covered/slates";
import { localLogo } from "@/lib/covered/logos";
import { isAdminEmail } from "@/lib/covered/server/db";
import { requireAdmin, requireProfile, requireUser } from "./session";

export type FormState = { error?: string; ok?: boolean; added?: number; games?: number; settled?: number } | null;

/* Profile ---------------------------------------------------------------- */

export async function saveProfileAction(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const displayName = cleanText(form.get("displayName"), 1, 40);
  if (!displayName) return { error: "name" };
  const username = cleanUsername(form.get("username"));
  if (!username) return { error: "username" };

  let favTeam = null;
  const teamId = String(form.get("teamId") ?? "");
  if (/^\d{1,8}$/.test(teamId)) {
    const name = cleanText(form.get("teamName"), 1, 80);
    const logo = String(form.get("teamLogo") ?? "");
    const color = String(form.get("teamColor") ?? "");
    if (name) {
      favTeam = {
        id: teamId,
        name,
        // This site's copy, or else only ESPN's own host, so a profile cannot point images anywhere.
        logo: localLogo(teamId) ?? (/^https:\/\/a\.espncdn\.com\/[\w./-]+$/.test(logo) ? logo : null),
        color: /^[0-9a-f]{6}$/.test(color) ? color : null,
      };
    }
  }

  try {
    await saveProfile(user.id, { displayName, username, favTeam });
  } catch (error) {
    if (error instanceof CoveredError && error.code === "username_taken") return { error: "taken" };
    throw error;
  }
  revalidatePath("/covered", "layout");
  const next = form.get("next");
  if (typeof next === "string" && next) redirect(safeNext(next));
  return { ok: true };
}

/** The first sign in tour was finished or skipped, so it does not open again by itself. */
export async function finishTourAction(): Promise<void> {
  const user = await requireProfile();
  await markToured(user.id);
}

/* Leagues ---------------------------------------------------------------- */

export async function createLeagueAction(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireProfile();
  const name = cleanText(form.get("name"), 2, 40);
  if (!name) return { error: "name" };
  const chips = cleanStartingChips(form.get("chips"));
  if (!chips) return { error: "chips" };
  const slate = openSlates(Date.now()).find((s) => s.key === String(form.get("slate") ?? ""))?.key;
  if (!slate) return { error: "slate" };
  const code = await createLeague(user.id, name, slate, chips);
  redirect(`/covered/l/${code}`);
}

/** The name, for the league's maker (or an admin). Anyone else gets nothing changed. */
export async function saveLeagueSettingsAction(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireProfile();
  const league = await leagueForMember(String(form.get("league") ?? ""), user.id);
  if (!league || !canManage(league, user, isAdminEmail(user.email))) return { error: "generic" };
  const name = cleanText(form.get("name"), 2, 40);
  if (!name) return { error: "name" };
  await renameLeague(league.id, name);
  revalidatePath(`/covered/l/${league.code}`, "layout");
  return { ok: true };
}

/** The same chips to every player, from the league's maker (or an admin). */
export async function addChipsAction(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireProfile();
  const league = await leagueForMember(String(form.get("league") ?? ""), user.id);
  if (!league || !canManage(league, user, isAdminEmail(user.email))) return { error: "generic" };
  const amount = cleanAddedChips(form.get("amount"));
  if (!amount) return { error: "generic" };
  try {
    await addChips(league.id, user.id, amount);
  } catch (error) {
    if (error instanceof CoveredError && error.code === "too_many_added") return { error: "limit" };
    throw error;
  }
  revalidatePath("/covered", "layout");
  return { ok: true, added: amount };
}

export async function joinLeagueAction(form: FormData): Promise<void> {
  const invite = String(form.get("invite") ?? "");
  const user = await requireProfile(`/covered/join/${invite}`);
  const code = await joinLeague(invite, user.id);
  redirect(`/covered/l/${code}`);
}

/* Bets ------------------------------------------------------------------- */

export type BetResponse = { ok: true; balance: number } | { ok: false; error: string; line?: number };

export async function placeBetAction(input: { league: string; gameId: string; side: string; line: number; stake: number }): Promise<BetResponse> {
  const user = await requireProfile();
  const league = await leagueForMember(String(input.league), user.id);
  if (!league) return { ok: false, error: "generic" };
  if (input.side !== "home" && input.side !== "away") return { ok: false, error: "generic" };
  if (typeof input.line !== "number" || !Number.isFinite(input.line)) return { ok: false, error: "generic" };
  // A stake is checked against the real balance inside the transaction; this
  // only turns away what is not a whole positive number.
  const stake = checkStake(input.stake, Number.MAX_SAFE_INTEGER);
  if (!stake.ok) return { ok: false, error: stake.reason };

  await freshen(league.slate);
  try {
    const { balance } = await placeBet({
      leagueId: league.id,
      userId: user.id,
      gameId: String(input.gameId),
      side: input.side,
      line: input.line,
      stake: stake.stake,
    });
    revalidatePath(`/covered/l/${league.code}`);
    return { ok: true, balance };
  } catch (error) {
    if (error instanceof CoveredError) {
      return { ok: false, error: error.code, line: error.code === "line_moved" ? (error.detail as number) : undefined };
    }
    throw error;
  }
}

export async function cancelBetAction(form: FormData): Promise<void> {
  const user = await requireProfile();
  const code = String(form.get("league") ?? "");
  const league = await leagueForMember(code, user.id);
  if (!league) redirect("/covered/home");
  try {
    await cancelBet(league.id, user.id, String(form.get("bet") ?? ""));
  } catch (error) {
    if (!(error instanceof CoveredError)) throw error;
  }
  revalidatePath(`/covered/l/${code}`);
}

/* Admin ------------------------------------------------------------------ */

export async function syncAction(): Promise<FormState> {
  await requireAdmin();
  const { games, settled } = await syncAll();
  revalidatePath("/covered", "layout");
  return { ok: true, games, settled };
}

export async function adminLineAction(form: FormData): Promise<void> {
  const admin = await requireAdmin();
  const gameId = String(form.get("game") ?? "");
  if (form.get("clear")) await setManualLine(admin, gameId, null);
  else {
    const line = Number(String(form.get("line") ?? "").replace("−", "-"));
    // Half points only, as books post them.
    if (Number.isFinite(line) && Math.abs(line) <= 99 && Number.isInteger(line * 2)) await setManualLine(admin, gameId, line);
  }
  revalidatePath("/covered", "layout");
}

export async function adminResultAction(form: FormData): Promise<void> {
  const admin = await requireAdmin();
  const gameId = String(form.get("game") ?? "");
  if (form.get("clear")) await setManualResult(admin, gameId, null);
  else if (form.get("void")) await setManualResult(admin, gameId, "void");
  else {
    const home = Number(form.get("home"));
    const away = Number(form.get("away"));
    if (Number.isInteger(home) && Number.isInteger(away) && home >= 0 && away >= 0 && home < 200 && away < 200) {
      await setManualResult(admin, gameId, { home, away });
    }
  }
  // Settle what a manual result just made final, without waiting for a sync.
  for (const slate of SLATES) await settleFinished(slate.key);
  revalidatePath("/covered", "layout");
}
