import { api } from "#lib/api/client.ts";
import type { Job, Paginated } from "#lib/types/api.ts";

// The newest open jobs, at most six, for the landing page. If the API is down the page still renders.
export async function load() {
  const jobs = await api<Paginated<Job>>("/jobs?limit=6").catch(() => null);
  return { jobs: jobs?.items ?? [], total: jobs?.total ?? 0 };
}
