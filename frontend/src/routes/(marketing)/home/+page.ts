import { api } from "#lib/api/client.ts";
import type { Job, Paginated, PublicTestimonial } from "#lib/types/api.ts";

// The newest open jobs (at most six) and approved testimonials (at most three). If the API is down the page still renders.
export async function load() {
  const [jobs, testimonials] = await Promise.all([
    api<Paginated<Job>>("/jobs?limit=6").catch(() => null),
    api<{ items: PublicTestimonial[] }>("/testimonials?limit=3").catch(() => null),
  ]);
  return { jobs: jobs?.items ?? [], total: jobs?.total ?? 0, testimonials: testimonials?.items ?? [] };
}
