import { api } from "#lib/api/client.ts";
import type { AuditLog, Paginated } from "#lib/types/api.ts";

// ?action=, ?from=, ?to= and ?page= go straight to the API; empty form fields are dropped.
export async function load({ url }) {
  const query = new URLSearchParams(url.search);
  for (const [key, value] of [...query]) if (!value) query.delete(key);
  query.set("limit", "20");
  return {
    logs: await api<Paginated<AuditLog>>(`/admin/audit-logs?${query}`),
    filter: { action: url.searchParams.get("action") ?? "", from: url.searchParams.get("from") ?? "", to: url.searchParams.get("to") ?? "" },
  };
}
