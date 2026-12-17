import { Router } from "express";
import { z } from "zod";
import { ApplicationStatus, type Prisma } from "../generated/prisma/client";
import { HttpError, parse } from "../lib/errors";
import { sendMail } from "../lib/mailer";
import { pageQuery, paginated, toSkipTake } from "../lib/pagination";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../middleware/auth";
import { absolutePath, removeFile, storedPath, uploadFile } from "../middleware/upload";

export const applicationsRouter = Router();

const applicationInclude = {
  job: { select: { id: true, title: true, company: true, status: true, ownerId: true } },
  applicant: { select: { id: true, name: true, email: true } },
} satisfies Prisma.ApplicationInclude;

type ApplicationWithRelations = Prisma.ApplicationGetPayload<{ include: typeof applicationInclude }>;

function toApplication(a: ApplicationWithRelations) {
  return {
    id: a.id,
    status: a.status,
    coverNote: a.coverNote,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
    job: { id: a.job.id, title: a.job.title, company: a.job.company, status: a.job.status },
    applicant: a.applicant,
  };
}

const idParams = z.object({ id: z.string() });
const applyBody = z.object({ coverNote: z.string().trim().max(2000).optional() });
const listQuery = z.object({ status: z.enum(ApplicationStatus).optional(), ...pageQuery });
// jobId answers "did I already apply to this job?" on the job page.
const myListQuery = listQuery.extend({ jobId: z.string().optional() });
// The applicant creates SUBMITTED; the job owner moves it forward.
const statusBody = z.object({ status: z.enum(["REVIEWED", "ACCEPTED", "REJECTED"]) });

async function findApplication(id: string) {
  const application = await prisma.application.findUnique({ where: { id }, include: applicationInclude });
  if (!application) throw new HttpError(404, "NOT_FOUND", "Application not found");
  return application;
}

// The applicant and the owner of the job may see an application; nobody else.
function canView(a: ApplicationWithRelations, userId: string) {
  return a.applicant.id === userId || a.job.ownerId === userId;
}

applicationsRouter.post(
  "/jobs/:id/applications",
  requireAuth,
  requireRole("APPLICANT"),
  uploadFile("cv", "cvs", ["pdf"]),
  async (req, res) => {
    const cvPath = storedPath(req.file!);
    try {
      const { id: jobId } = parse(idParams, req.params);
      const body = parse(applyBody, req.body);

      const job = await prisma.job.findUnique({ where: { id: jobId }, include: { owner: true } });
      if (!job) throw new HttpError(404, "NOT_FOUND", "Job not found");
      if (job.status !== "OPEN") throw new HttpError(400, "JOB_CLOSED", "This job is no longer accepting applications");
      // The deadline is a whole day: applying on the deadline itself is still fine.
      const today = new Date(new Date().toISOString().slice(0, 10));
      if (job.deadline && job.deadline < today) throw new HttpError(400, "JOB_CLOSED", "The deadline has passed");

      const existing = await prisma.application.findUnique({
        where: { jobId_applicantId: { jobId, applicantId: req.user!.id } },
      });
      if (existing) throw new HttpError(409, "ALREADY_APPLIED", "You already applied to this job");

      const application = await prisma.application.create({
        data: { jobId, applicantId: req.user!.id, coverNote: body.coverNote || null, cvPath },
        include: applicationInclude,
      });

      await sendMail({
        to: job.owner.email,
        subject: `New application for ${job.title}`,
        text: `Hi ${job.owner.name},\n\n${application.applicant.name} applied to "${job.title}" at ${job.company}.\nOpen TCancy to review the application.`,
      });

      res.status(201).json({ application: toApplication(application) });
    } catch (err) {
      // Nothing was saved, so the uploaded CV must not stay on disk.
      removeFile(cvPath);
      throw err;
    }
  },
);

applicationsRouter.get("/jobs/:id/applications", requireAuth, requireRole("ALUMNI"), async (req, res) => {
  const { id: jobId } = parse(idParams, req.params);
  const query = parse(listQuery, req.query);

  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) throw new HttpError(404, "NOT_FOUND", "Job not found");
  if (job.ownerId !== req.user!.id) throw new HttpError(403, "FORBIDDEN", "This job belongs to another alumni");

  const where: Prisma.ApplicationWhereInput = { jobId, status: query.status };
  const [items, total] = await prisma.$transaction([
    prisma.application.findMany({
      where,
      include: applicationInclude,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      ...toSkipTake(query),
    }),
    prisma.application.count({ where }),
  ]);
  res.json(paginated(items.map(toApplication), total, query));
});

applicationsRouter.get("/me/applications", requireAuth, requireRole("APPLICANT"), async (req, res) => {
  const query = parse(myListQuery, req.query);
  const where: Prisma.ApplicationWhereInput = { applicantId: req.user!.id, jobId: query.jobId, status: query.status };

  const [items, total] = await prisma.$transaction([
    prisma.application.findMany({
      where,
      include: applicationInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...toSkipTake(query),
    }),
    prisma.application.count({ where }),
  ]);
  res.json(paginated(items.map(toApplication), total, query));
});

applicationsRouter.get("/applications/:id", requireAuth, async (req, res) => {
  const { id } = parse(idParams, req.params);
  const application = await findApplication(id);
  if (!canView(application, req.user!.id)) throw new HttpError(403, "FORBIDDEN", "Not your application");
  res.json({ application: toApplication(application) });
});

applicationsRouter.get("/applications/:id/cv", requireAuth, async (req, res) => {
  const { id } = parse(idParams, req.params);
  const application = await findApplication(id);
  if (!canView(application, req.user!.id)) throw new HttpError(403, "FORBIDDEN", "Not your application");
  res.sendFile(absolutePath(application.cvPath));
});

applicationsRouter.patch("/applications/:id/status", requireAuth, requireRole("ALUMNI"), async (req, res) => {
  const { id } = parse(idParams, req.params);
  const body = parse(statusBody, req.body);
  const application = await findApplication(id);
  if (application.job.ownerId !== req.user!.id) {
    throw new HttpError(403, "FORBIDDEN", "Only the job owner can change the status");
  }
  if (application.status === body.status) {
    res.json({ application: toApplication(application) });
    return;
  }

  const updated = await prisma.application.update({
    where: { id },
    data: { status: body.status },
    include: applicationInclude,
  });

  const message = {
    REVIEWED: "is being reviewed",
    ACCEPTED: "was accepted. The company will contact you for the next steps",
    REJECTED: "was not selected this time",
  }[body.status];
  await sendMail({
    to: updated.applicant.email,
    subject: `Update on your application for ${updated.job.title}`,
    text: `Hi ${updated.applicant.name},\n\nYour application for "${updated.job.title}" at ${updated.job.company} ${message}.`,
  });

  res.json({ application: toApplication(updated) });
});

applicationsRouter.delete("/me/applications/:id", requireAuth, requireRole("APPLICANT"), async (req, res) => {
  const { id } = parse(idParams, req.params);
  const application = await prisma.application.findUnique({ where: { id } });
  if (!application) throw new HttpError(404, "NOT_FOUND", "Application not found");
  if (application.applicantId !== req.user!.id) throw new HttpError(403, "FORBIDDEN", "Not your application");
  if (application.status !== "SUBMITTED") {
    throw new HttpError(409, "ALREADY_PROCESSED", "Only applications that are not reviewed yet can be withdrawn");
  }

  await prisma.application.delete({ where: { id } });
  removeFile(application.cvPath);
  res.json({ id, deleted: true });
});
