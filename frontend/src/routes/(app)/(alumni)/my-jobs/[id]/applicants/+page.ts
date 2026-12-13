import { api } from "#lib/api/client.ts";
import type { Application, Job, Paginated } from "#lib/types/api.ts";

export async function load({ params, url, depends }) {
  depends("app:applicants");
  const [{ job }, applications] = await Promise.all([
    api<{ job: Job }>(`/jobs/${params.id}`),
    api<Paginated<Application>>(`/jobs/${params.id}/applications${url.search}`),
  ]);
  return { job, applications };
}
