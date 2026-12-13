import { api } from "#lib/api/client.ts";
import type { Job, Paginated, Skill } from "#lib/types/api.ts";

// Filters live in the URL (?q=&type=&page=…), so results can be bookmarked and the back button works.
// The query string is passed to the backend as-is; it validates it.
export async function load({ url }) {
  const [jobs, skills] = await Promise.all([
    api<Paginated<Job>>(`/jobs${url.search}`),
    api<{ items: Skill[] }>("/skills"),
  ]);
  return { jobs, skills: skills.items };
}
