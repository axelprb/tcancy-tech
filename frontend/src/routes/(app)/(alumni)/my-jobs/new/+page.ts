import { error } from "@sveltejs/kit";
import { api } from "#lib/api/client.ts";
import { auth } from "#lib/state/auth.svelte.ts";
import type { Skill } from "#lib/types/api.ts";

export async function load({ parent }) {
  await parent();
  if (auth.user?.alumniStatus !== "VERIFIED") error(403, "Get verified as an alumnus before posting jobs.");
  return { skills: (await api<{ items: Skill[] }>("/skills")).items };
}
