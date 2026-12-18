import { Router } from "express";
import { z } from "zod";
import { ApplicationStatus, JobStatus, type Prisma } from "../generated/prisma/client";
import { startOfToday } from "../lib/dates";
import { parse } from "../lib/errors";
import { jobInclude, toJob } from "../lib/jobs";
import { rankJobs } from "../lib/matching";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../middleware/auth";

export const dashboardRouter = Router();

const matchesQuery = z.object({ limit: z.coerce.number().int().min(1).max(20).default(10) });

// Jobs an applicant can still apply to that ask for at least one of their skills.
dashboardRouter.get("/me/matches", requireAuth, requireRole("APPLICANT"), async (req, res) => {
  const { limit } = parse(matchesQuery, req.query);
  const me = await prisma.user.findUniqueOrThrow({
    where: { id: req.user!.id },
    include: { profile: true, skills: true },
  });
  const skillIds = me.skills.map((s) => s.skillId);

  // ponytail: ranks the 200 newest candidates in memory. Rank in SQL if there are ever more open jobs than that.
  const jobs = await prisma.job.findMany({
    where: {
      status: "OPEN",
      owner: { status: "ACTIVE" },
      OR: [{ deadline: null }, { deadline: { gte: startOfToday() } }],
      skills: { some: { skillId: { in: skillIds } } },
      applications: { none: { applicantId: me.id } },
    },
    include: jobInclude,
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  const ranked = rankJobs(jobs, {
    skillIds,
    type: me.profile?.preferredType ?? null,
    location: me.profile?.preferredLocation ?? null,
  });
  res.json({ items: ranked.slice(0, limit).map((r) => ({ ...toJob(r.job), matchedSkills: r.matchedSkills })) });
});

// groupBy leaves out statuses without rows, so they are filled in with 0.
function countByStatus<S extends string>(statuses: Record<string, S>, rows: { status: S; _count: number }[]) {
  return Object.fromEntries(
    Object.values(statuses).map((s) => [s, rows.find((r) => r.status === s)?._count ?? 0]),
  ) as Record<S, number>;
}

async function countApplications(where: Prisma.ApplicationWhereInput) {
  const rows = await prisma.application.groupBy({ by: ["status"], where, _count: true });
  return countByStatus(ApplicationStatus, rows);
}

dashboardRouter.get("/me/dashboard", requireAuth, requireRole("APPLICANT", "ALUMNI"), async (req, res) => {
  const { id, role } = req.user!;
  if (role === "APPLICANT") {
    res.json({ applications: await countApplications({ applicantId: id }) });
    return;
  }

  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [jobs, applications, newApplications] = await Promise.all([
    prisma.job.groupBy({ by: ["status"], where: { ownerId: id }, _count: true }),
    countApplications({ job: { ownerId: id } }),
    prisma.application.count({ where: { job: { ownerId: id }, createdAt: { gte: weekAgo } } }),
  ]);
  res.json({ jobs: countByStatus(JobStatus, jobs), applications, newApplications });
});
