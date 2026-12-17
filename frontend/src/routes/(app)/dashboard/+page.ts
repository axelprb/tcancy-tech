import { api } from "#lib/api/client.ts";
import { guard } from "#lib/auth/guard.ts";
import { auth } from "#lib/state/auth.svelte.ts";
import type { AlumniStats, Application, ApplicationStatus, MatchedJob, MyJob, Paginated, Profile } from "#lib/types/api.ts";

export async function load({ parent, url }) {
  await parent(); // the root layout restores the session first
  guard(url, "APPLICANT", "ALUMNI");

  if (auth.user?.role === "ALUMNI") {
    const [stats, jobs] = await Promise.all([api<AlumniStats>("/me/dashboard"), api<Paginated<MyJob>>("/me/jobs?limit=5")]);
    return { alumni: { stats, jobs: jobs.items } };
  }

  const [stats, recent, matches, { profile }] = await Promise.all([
    api<{ applications: Record<ApplicationStatus, number> }>("/me/dashboard"),
    api<Paginated<Application>>("/me/applications?limit=5"),
    api<{ items: MatchedJob[] }>("/me/matches?limit=3"),
    api<{ profile: Profile }>("/me/profile"),
  ]);
  return {
    applicant: {
      counts: stats.applications,
      recent: recent.items,
      matches: matches.items,
      hasSkills: profile.skills.length > 0,
    },
  };
}
