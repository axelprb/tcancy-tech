import type { JobType } from "../generated/prisma/client";

type Candidate = { type: JobType; location: string | null; createdAt: Date; skills: { skill: { id: number; name: string } }[] };
type Preferences = { skillIds: number[]; type: JobType | null; location: string | null };

// Best first: most shared skills, then preferred type and location, then newest.
export function rankJobs<T extends Candidate>(jobs: T[], wants: Preferences) {
  const mine = new Set(wants.skillIds);
  const place = wants.location?.toLowerCase();
  return jobs
    .map((job) => ({
      job,
      matchedSkills: job.skills.map((s) => s.skill).filter((skill) => mine.has(skill.id)),
      preference: Number(job.type === wants.type) + Number(!!place && !!job.location?.toLowerCase().includes(place)),
    }))
    .sort(
      (a, b) =>
        b.matchedSkills.length - a.matchedSkills.length ||
        b.preference - a.preference ||
        b.job.createdAt.getTime() - a.job.createdAt.getTime(),
    );
}
