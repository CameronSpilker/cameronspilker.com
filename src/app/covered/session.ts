import { redirect } from "next/navigation";
import { currentUser, type User } from "@/lib/covered/server/auth";
import { isAdminEmail } from "@/lib/covered/server/db";

/** The signed in user, or a trip back to the landing page. */
export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) redirect("/covered");
  return user;
}

/** As above, and with a username picked, which every league page shows. */
export async function requireProfile(next?: string): Promise<User & { username: string }> {
  const user = await requireUser();
  if (!user.username) redirect(`/covered/profile?welcome=1${next ? `&next=${encodeURIComponent(next)}` : ""}`);
  return user as User & { username: string };
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (!isAdminEmail(user.email)) redirect("/covered/home");
  return user;
}
