import { api } from "#lib/api/client.ts";
import type { AlumniEntry, Paginated } from "#lib/types/api.ts";

// No ?status= means the review queue (PENDING); ?status=ALL drops the filter.
export async function load({ url, depends }) {
  depends("app:alumni");
  const query = new URLSearchParams(url.search);
  const status = query.get("status");
  if (!status) query.set("status", "PENDING");
  else if (status === "ALL") query.delete("status");
  return { alumni: await api<Paginated<AlumniEntry>>(`/admin/alumni?${query}`), q: url.searchParams.get("q") ?? "" };
}
