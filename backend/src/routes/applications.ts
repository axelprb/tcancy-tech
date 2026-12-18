import { Router } from "express";
import { z } from "zod";
import { ApplicationStatus, type DocumentType, type Prisma } from "../generated/prisma/client";
import { canMove } from "../lib/application-status";
import { audit } from "../lib/audit";
import { startOfToday } from "../lib/dates";
import { HttpError, parse } from "../lib/errors";
import { sendMail } from "../lib/mailer";
import { pageQuery, paginated, toSkipTake } from "../lib/pagination";
import { prisma } from "../lib/prisma";
import { sendFile, temporaryUrl } from "../lib/storage";
import { requireAuth, requireRole } from "../middleware/auth";

export const applicationsRouter = Router();

const applicationInclude = {
  cvDocument: { select: { path: true } },
  videoDocument: { select: { path: true } },
  job: { select: { id: true, title: true, company: true, status: true, ownerId: true } },
  applicant: {
    select: {
      id: true,
      name: true,
      email: true,
      profile: { select: { classYear: true, phone: true } },
      skills: { select: { skill: { select: { id: true, name: true } } }, orderBy: { skill: { name: "asc" } } },
    },
  },
} satisfies Prisma.ApplicationInclude;

type ApplicationWithRelations = Prisma.ApplicationGetPayload<{ include: typeof applicationInclude }>;

function toApplication(a: ApplicationWithRelations) {
  return {
    id: a.id,
    status: a.status,
    coverNote: a.coverNote,
    hasVideo: !!a.videoDocument,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
    job: { id: a.job.id, title: a.job.title, company: a.job.company, status: a.job.status },
    // Phone, class year and skills only leave the server here: the applicant sees their own, the job owner their applicants'.
    applicant: {
      id: a.applicant.id,
      name: a.applicant.name,
      email: a.applicant.email,
      classYear: a.applicant.profile?.classYear ?? null,
      phone: a.applicant.profile?.phone ?? null,
      skills: a.applicant.skills.map((s) => s.skill),
    },
  };
}

const idParams = z.object({ id: z.string() });
const applyBody = z.object({
  cvDocumentId: z.string(),
  videoDocumentId: z.string().nullish(),
  coverNote: z.string().trim().max(2000).nullish(),
});
const listQuery = z.object({ status: z.enum(ApplicationStatus).optional(), ...pageQuery });
// jobId answers "did I already apply to this job?" on the job page.
const myListQuery = listQuery.extend({ jobId: z.string().optional() });
// The applicant creates SUBMITTED; the job owner moves it forward.
const statusBody = z.object({
  status: z.enum(["REVIEWED", "ACCEPTED", "REJECTED"]),
  // Shown to the applicant in the timeline and in the email.
  note: z.string().trim().max(500).optional(),
});

async function findApplication(id: string) {
  const application = await prisma.application.findUnique({ where: { id }, include: applicationInclude });
  if (!application) throw new HttpError(404, "NOT_FOUND", "Application not found");
  return application;
}

// The applicant and the owner of the job may see an application; nobody else.
function canView(a: ApplicationWithRelations, userId: string) {
  return a.applicant.id === userId || a.job.ownerId === userId;
}

// Documents must belong to the applicant and have the right type; otherwise they count as unknown.
async function checkDocument(userId: string, type: DocumentType, id: string, field: string) {
  if (!(await prisma.document.findFirst({ where: { id, userId, type } }))) {
    throw new HttpError(400, "VALIDATION_ERROR", "Invalid input", [{ path: field, message: "Unknown document" }]);
  }
}

applicationsRouter.post("/jobs/:id/applications", requireAuth, requireRole("APPLICANT"), async (req, res) => {
  const { id: jobId } = parse(idParams, req.params);
  const body = parse(applyBody, req.body);
  const applicantId = req.user!.id;

  const job = await prisma.job.findUnique({ where: { id: jobId }, include: { owner: true } });
  if (!job) throw new HttpError(404, "NOT_FOUND", "Job not found");
  if (job.status !== "OPEN" || job.owner.status !== "ACTIVE") throw new HttpError(400, "JOB_CLOSED", "This job is no longer accepting applications");
  // The deadline is a whole day: applying on the deadline itself is still fine.
  if (job.deadline && job.deadline < startOfToday()) throw new HttpError(400, "JOB_CLOSED", "The deadline has passed");

  const existing = await prisma.application.findUnique({ where: { jobId_applicantId: { jobId, applicantId } } });
  if (existing) throw new HttpError(409, "ALREADY_APPLIED", "You already applied to this job");

  await checkDocument(applicantId, "CV", body.cvDocumentId, "cvDocumentId");
  if (body.videoDocumentId) await checkDocument(applicantId, "VIDEO", body.videoDocumentId, "videoDocumentId");

  const application = await prisma.application.create({
    data: {
      jobId,
      applicantId,
      coverNote: body.coverNote || null,
      cvDocumentId: body.cvDocumentId,
      videoDocumentId: body.videoDocumentId ?? null,
    },
    include: applicationInclude,
  });
  await audit(req, "APPLICATION_CREATE", { target: { type: "application", id: application.id } });

  await sendMail({
    to: job.owner.email,
    subject: `New application for ${job.title}`,
    text: `Hi ${job.owner.name},\n\n${application.applicant.name} applied to "${job.title}" at ${job.company}.\nOpen TCancy to review the application.`,
  });

  res.status(201).json({ application: toApplication(application) });
});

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
  const history = await prisma.applicationStatusHistory.findMany({
    where: { applicationId: id },
    select: { id: true, fromStatus: true, toStatus: true, note: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
  res.json({ application: { ...toApplication(application), history } });
});

applicationsRouter.get("/applications/:id/cv", requireAuth, async (req, res) => {
  const { id } = parse(idParams, req.params);
  const application = await findApplication(id);
  if (!canView(application, req.user!.id)) throw new HttpError(403, "FORBIDDEN", "Not your application");
  await audit(req, "FILE_VIEW", { target: { type: "application", id }, details: { file: "CV" } });
  await sendFile(res, application.cvDocument.path);
});

applicationsRouter.get("/applications/:id/video", requireAuth, async (req, res) => {
  const { id } = parse(idParams, req.params);
  const application = await findApplication(id);
  if (!canView(application, req.user!.id)) throw new HttpError(403, "FORBIDDEN", "Not your application");
  if (!application.videoDocument) throw new HttpError(404, "NOT_FOUND", "This application has no video");
  await audit(req, "FILE_VIEW", { target: { type: "application", id }, details: { file: "VIDEO" } });
  res.json({ url: await temporaryUrl(application.videoDocument.path) });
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

  if (!canMove(application.status, body.status)) {
    throw new HttpError(409, "INVALID_TRANSITION", `Cannot change ${application.status} to ${body.status}`);
  }

  const note = body.note || null;
  // The nested create runs in the same transaction. Matching on the old status means two changes at once cannot both win.
  const updated = await prisma.application.update({
    where: { id, status: application.status },
    data: {
      status: body.status,
      history: { create: { fromStatus: application.status, toStatus: body.status, note } },
    },
    include: applicationInclude,
  });
  // The note itself stays out of the log: it is a message to the applicant.
  await audit(req, "APPLICATION_STATUS", {
    target: { type: "application", id },
    details: { from: application.status, to: body.status },
  });

  const message = {
    REVIEWED: "is being reviewed",
    ACCEPTED: "was accepted. The company will contact you for the next steps",
    REJECTED: "was not selected this time",
  }[body.status];
  await sendMail({
    to: updated.applicant.email,
    subject: `Update on your application for ${updated.job.title}`,
    text: `Hi ${updated.applicant.name},\n\nYour application for "${updated.job.title}" at ${updated.job.company} ${message}.${note ? `\n\nNote from the job owner:\n${note}` : ""}`,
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
  await audit(req, "APPLICATION_WITHDRAW", { target: { type: "application", id } });
  res.json({ id, deleted: true });
});
