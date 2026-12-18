import { api } from "#lib/api/client.ts";
import type { AdminOverview } from "#lib/types/api.ts";

export async function load() {
  return { overview: await api<AdminOverview>("/admin/overview") };
}
