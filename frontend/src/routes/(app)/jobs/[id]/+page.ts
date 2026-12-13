import { error } from "@sveltejs/kit";
import { api, ApiError } from "#lib/api/client.ts";
import type { Job } from "#lib/types/api.ts";

export async function load({ params }) {
  try {
    return await api<{ job: Job }>(`/jobs/${params.id}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) error(404, "Job not found");
    throw e;
  }
}
