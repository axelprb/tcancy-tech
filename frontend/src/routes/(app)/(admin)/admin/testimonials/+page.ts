import { api } from "#lib/api/client.ts";
import type { Paginated, Testimonial } from "#lib/types/api.ts";

// No ?status= means the review queue (PENDING); ?status=ALL drops the filter.
export async function load({ url, depends }) {
  depends("app:testimonials");
  const query = new URLSearchParams(url.search);
  const status = query.get("status");
  if (!status) query.set("status", "PENDING");
  else if (status === "ALL") query.delete("status");
  return { testimonials: await api<Paginated<Testimonial>>(`/admin/testimonials?${query}`) };
}
