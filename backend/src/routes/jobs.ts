import { Router } from "express";
import { z } from "zod";
import { JobStatus, JobType, WorkMode, type Prisma } from "../generated/prisma/client";
import { startOfToday } from "../lib/dates";
import { HttpError, parse } from "../lib/errors";
import { pageQuery, paginated, toSkipTake } from "../lib/pagination";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../middleware/auth";
import { removeFile } from "../middleware/upload";

export const jobsRouter = Router();

// Everything a job response needs from related tables.
const jobInclude = {
  owner: { select: { id: true, name: true } },
  skills: { select: { skill: { select: { id: true, name: true } } }, orderBy: { skill: { name: "asc" } } },
} satisfies Prisma.JobInclude;

type JobWithRelations = Prisma.JobGetPayload<{ include: typeof jobInclude }>;

function toJob(job: JobWithRelations) {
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

const jobBody = z.object({
  title: z.string().trim().min(1).max(150),
  company: z.string().trim().min(1).max(150),
  type: z.enum(JobType),
  workMode: z.enum(WorkMode),
  location: z.string().trim().max(150).nullish(),
  description: z.string().trim().min(1).max(5000),
  requirements: z.string().trim().max(5000).nullish(),
  deadline: z.iso.date().nullish(),
  status: z.enum(JobStatus).default("OPEN"),
  skillIds: z.array(z.number().int().positive()).max(20).default([]),
});

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  type: z.enum(JobType).optional(),
  workMode: z.enum(WorkMode).optional(),
  location: z.string().trim().max(100).optional(),
  status: z.enum(JobStatus).default("OPEN"),
  // "1,4,7": the job must have every one of these skills.
  skills: z
    .string()
    .regex(/^\d+(,\d+)*$/, "Comma-separated skill ids")
    .transform((s) => s.split(",").map(Number))
    .optional(),
  ...pageQuery,
});

const myJobsQuery = z.object({ status: z.enum(JobStatus).optional(), ...pageQuery });

const idParams = z.object({ id: z.string() });

// Rejects unknown skill ids with a clear 400 instead of a foreign-key error.
async function checkSkills(skillIds: number[]) {
  const unique = [...new Set(skillIds)];
  const found = await prisma.skill.count({ where: { id: { in: unique } } });
  if (found !== unique.length) {
    throw new HttpError(400, "VALIDATION_ERROR", "Invalid input", [{ path: "skillIds", message: "Unknown skill id" }]);
  }
  return unique;
}

// Loads a job and checks the caller owns it: 404 if it does not exist, 403 if it belongs to someone else.
async function findOwnJob(id: string, userId: string) {
  const job = await prisma.job.findUnique({ where: { id } });
  if (!job) throw new HttpError(404, "NOT_FOUND", "Job not found");
  if (job.ownerId !== userId) throw new HttpError(403, "FORBIDDEN", "This job belongs to another alumni");
  return job;
}

// A new deadline may not be in the past. `current` lets an old job be edited without touching its expired deadline.
function checkDeadline(deadline: string | null | undefined, current: Date | null = null) {
  if (!deadline) return;
  const date = new Date(deadline);
  if (date < startOfToday() && date.getTime() !== current?.getTime()) {
    throw new HttpError(400, "VALIDATION_ERROR", "Invalid input", [
      { path: "deadline", message: "The deadline cannot be in the past" },
    ]);
  }
}

function jobData(body: z.infer<typeof jobBody>) {
  return {
    title: body.title,
    company: body.company,
    type: body.type,
    workMode: body.workMode,
    location: body.location ?? null,
    description: body.description,
    requirements: body.requirements || null,
    deadline: body.deadline ? new Date(body.deadline) : null,
    status: body.status,
  };
}

jobsRouter.get("/skills", async (_req, res) => {
  const skills = await prisma.skill.findMany({ orderBy: { name: "asc" } });
  res.json({ items: skills });
});

jobsRouter.get("/jobs", async (req, res) => {
  const query = parse(listQuery, req.query);
  const where: Prisma.JobWhereInput = {
    status: query.status,
    type: query.type,
    workMode: query.workMode,
    location: query.location ? { contains: query.location, mode: "insensitive" } : undefined,
    OR: query.q
      ? [
          { title: { contains: query.q, mode: "insensitive" } },
          { company: { contains: query.q, mode: "insensitive" } },
          { description: { contains: query.q, mode: "insensitive" } },
        ]
      : undefined,
    AND: query.skills?.map((skillId) => ({ skills: { some: { skillId } } })),
  };

  const [items, total] = await prisma.$transaction([
    prisma.job.findMany({
      where,
      include: jobInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...toSkipTake(query),
    }),
    prisma.job.count({ where }),
  ]);
  res.json(paginated(items.map(toJob), total, query));
});

jobsRouter.get("/jobs/:id", async (req, res) => {
  const { id } = parse(idParams, req.params);
  const job = await prisma.job.findUnique({ where: { id }, include: jobInclude });
  if (!job) throw new HttpError(404, "NOT_FOUND", "Job not found");
  res.json({ job: toJob(job) });
});

jobsRouter.get("/me/jobs", requireAuth, requireRole("ALUMNI"), async (req, res) => {
  const query = parse(myJobsQuery, req.query);
  const where: Prisma.JobWhereInput = { ownerId: req.user!.id, status: query.status };

  const [items, total] = await prisma.$transaction([
    prisma.job.findMany({
      where,
      include: { ...jobInclude, _count: { select: { applications: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...toSkipTake(query),
    }),
    prisma.job.count({ where }),
  ]);
  const jobs = items.map((job) => ({ ...toJob(job), applicationCount: job._count.applications }));
  res.json(paginated(jobs, total, query));
});

jobsRouter.post("/jobs", requireAuth, requireRole("ALUMNI"), async (req, res) => {
  const body = parse(jobBody, req.body);
  checkDeadline(body.deadline);

  // The role is in the token, but verification can change at any time, so it is read fresh.
  const me = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
  if (me.alumniStatus !== "VERIFIED") {
    throw new HttpError(403, "NOT_VERIFIED", "Only verified alumni can post jobs");
  }

  const skillIds = await checkSkills(body.skillIds);
  const job = await prisma.job.create({
    data: {
      ...jobData(body),
      ownerId: me.id,
      skills: { create: skillIds.map((skillId) => ({ skillId })) },
    },
    include: jobInclude,
  });
  res.status(201).json({ job: toJob(job) });
});

jobsRouter.put("/jobs/:id", requireAuth, requireRole("ALUMNI"), async (req, res) => {
  const { id } = parse(idParams, req.params);
  const current = await findOwnJob(id, req.user!.id);
  const body = parse(jobBody, req.body);
  checkDeadline(body.deadline, current.deadline);
  const skillIds = await checkSkills(body.skillIds);

  const job = await prisma.job.update({
    where: { id },
    data: {
      ...jobData(body),
      // PUT replaces the whole job, including its skill list.
      skills: { deleteMany: {}, create: skillIds.map((skillId) => ({ skillId })) },
    },
    include: jobInclude,
  });
  res.json({ job: toJob(job) });
});

jobsRouter.delete("/jobs/:id", requireAuth, requireRole("ALUMNI"), async (req, res) => {
  const { id } = parse(idParams, req.params);
  await findOwnJob(id, req.user!.id);
  // Applications and skill links are removed by ON DELETE CASCADE; their CV files have to be removed by hand.
  const applications = await prisma.application.findMany({ where: { jobId: id }, select: { cvPath: true } });
  await prisma.job.delete({ where: { id } });
  applications.forEach((a) => removeFile(a.cvPath));
  res.json({ id, deleted: true });
});
