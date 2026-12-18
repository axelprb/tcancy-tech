import { api } from "#lib/api/client.ts";
import type { ApplicationDetail, Testimonial } from "#lib/types/api.ts";

export async function load({ params, depends }) {
  depends("app:testimonials");
  const [{ application }, mine] = await Promise.all([
    api<{ application: ApplicationDetail }>(`/applications/${params.id}`),
    api<{ items: Testimonial[] }>("/me/testimonials"),
  ]);
  return { application, testimonial: mine.items.find((t) => t.applicationId === params.id) ?? null };
}
