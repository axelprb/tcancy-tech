import { api } from "#lib/api/client.ts";
import type { MyJob, Paginated } from "#lib/types/api.ts";

export async function load({ url, depends }) {
  depends("app:my-jobs");
  return { jobs: await api<Paginated<MyJob>>(`/me/jobs${url.search}`) };
}
