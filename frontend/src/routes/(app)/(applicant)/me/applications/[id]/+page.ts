import { api } from "#lib/api/client.ts";
import type { ApplicationDetail } from "#lib/types/api.ts";

export async function load({ params }) {
  return api<{ application: ApplicationDetail }>(`/applications/${params.id}`);
}
