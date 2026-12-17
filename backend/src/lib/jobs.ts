import type { Prisma } from "../generated/prisma/client";

// Everything a job response needs from related tables.
export const jobInclude = {
  owner: { select: { id: true, name: true } },
  skills: { select: { skill: { select: { id: true, name: true } } }, orderBy: { skill: { name: "asc" } } },
} satisfies Prisma.JobInclude;

type JobWithRelations = Prisma.JobGetPayload<{ include: typeof jobInclude }>;

export function toJob(job: JobWithRelations) {
  return {
    id: job.id,
    title: job.title,
    company: job.company,
    type: job.type,
    workMode: job.workMode,
    location: job.location,
    description: job.description,
    requirements: job.requirements,
    // A DATE column comes back as midnight UTC; send just YYYY-MM-DD.
    deadline: job.deadline ? job.deadline.toISOString().slice(0, 10) : null,
    status: job.status,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
    owner: job.owner,
    skills: job.skills.map((s) => s.skill),
  };
}
