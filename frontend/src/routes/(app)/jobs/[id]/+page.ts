import { api } from "#lib/api/client.ts";
import { auth } from "#lib/state/auth.svelte.ts";
import type { Application, Job, Paginated } from "#lib/types/api.ts";

export async function load({ params, parent, depends }) {
  depends("app:job");
  await parent(); // the session must be restored before checking the role
  const [{ job }, mine] = await Promise.all([
    api<{ job: Job }>(`/jobs/${params.id}`),
    auth.user?.role === "APPLICANT"
      ? api<Paginated<Application>>(`/me/applications?jobId=${encodeURIComponent(params.id)}`)
      : null,
  ]);
  return { job, application: mine?.items[0] };
}
