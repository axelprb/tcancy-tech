import { error } from "@sveltejs/kit";
import { api } from "#lib/api/client.ts";
import { auth } from "#lib/state/auth.svelte.ts";
import type { Profile, Skill } from "#lib/types/api.ts";

export async function load({ parent }) {
  await parent();
  if (auth.user?.alumniStatus !== "VERIFIED") error(403, "Get verified as an alumnus before posting jobs.");
  const [skills, { profile }] = await Promise.all([
    api<{ items: Skill[] }>("/skills"),
    api<{ profile: Profile }>("/me/profile"),
  ]);
  return { skills: skills.items, company: profile.company };
}
