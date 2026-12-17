import { api } from "#lib/api/client.ts";
import { guard } from "#lib/auth/guard.ts";
import { auth } from "#lib/state/auth.svelte.ts";
import type { Profile, Skill } from "#lib/types/api.ts";

export async function load({ parent, url }) {
  await parent(); // the root layout restores the session first
  guard(url);
  // Admins have no profile, only a password to change.
  if (auth.user?.role === "ADMIN") return { profile: null, skills: [] };
  const [{ profile }, skills] = await Promise.all([
    api<{ profile: Profile }>("/me/profile"),
    api<{ items: Skill[] }>("/skills"),
  ]);
  return { profile, skills: skills.items };
}
