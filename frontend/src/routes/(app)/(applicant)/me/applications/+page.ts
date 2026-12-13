import { api } from "#lib/api/client.ts";
import type { Application, Paginated } from "#lib/types/api.ts";

export async function load({ url, depends }) {
  depends("app:applications");
  return { applications: await api<Paginated<Application>>(`/me/applications${url.search}`) };
}
