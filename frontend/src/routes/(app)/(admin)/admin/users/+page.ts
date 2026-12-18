import { api } from "#lib/api/client.ts";
import type { Paginated, User } from "#lib/types/api.ts";

// The URL is the filter: ?role=, ?status=, ?q= and ?page= go straight to the API.
export async function load({ url, depends }) {
  depends("app:users");
  const query = new URLSearchParams(url.search);
  for (const [key, value] of [...query]) if (!value) query.delete(key);
  return {
    users: await api<Paginated<User>>(`/admin/users?${query}`),
    q: url.searchParams.get("q") ?? "",
    role: url.searchParams.get("role") ?? "",
  };
}
