import { api } from "#lib/api/client.ts";
import { auth } from "#lib/state/auth.svelte.ts";
import type { Application, Document, Job, Paginated } from "#lib/types/api.ts";

export async function load({ params, parent, depends }) {
  depends("app:job");
  await parent(); // the session must be restored before checking the role
  const isApplicant = auth.user?.role === "APPLICANT";
  const [{ job }, mine, documents] = await Promise.all([
    api<{ job: Job }>(`/jobs/${params.id}`),
    isApplicant ? api<Paginated<Application>>(`/me/applications?jobId=${encodeURIComponent(params.id)}`) : null,
    isApplicant ? api<{ items: Document[] }>("/me/documents") : null,
  ]);
  return { job, application: mine?.items[0], documents: documents?.items ?? [] };
}
