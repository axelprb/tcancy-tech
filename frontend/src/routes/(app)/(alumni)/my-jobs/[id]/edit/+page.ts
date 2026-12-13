import { error } from "@sveltejs/kit";
import { api } from "#lib/api/client.ts";
import { auth } from "#lib/state/auth.svelte.ts";
import type { Job, Skill } from "#lib/types/api.ts";

export async function load({ params, parent }) {
  await parent();
  const [{ job }, skills] = await Promise.all([
    api<{ job: Job }>(`/jobs/${params.id}`),
    api<{ items: Skill[] }>("/skills"),
  ]);
  if (job.owner.id !== auth.user?.id) error(403, "You can only edit your own jobs.");
  return { job, skills: skills.items };
}
