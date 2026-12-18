import { Router } from "express";
import { z } from "zod";
import {
  AlumniStatus,
  ApplicationStatus,
  JobStatus,
  Role,
  TestimonialStatus,
  UserStatus,
  type Prisma,
} from "../generated/prisma/client";
import { audit, AUDIT_ACTIONS } from "../lib/audit";
import { HttpError, parse } from "../lib/errors";
import { sendMail } from "../lib/mailer";
import { pageQuery, paginated, toSkipTake } from "../lib/pagination";
import { prisma } from "../lib/prisma";
import { sendFile } from "../lib/storage";
import { toTestimonial, testimonialInclude } from "../lib/testimonials";
import { toPublicUser } from "../lib/users";
import { requireAuth, requireRole } from "../middleware/auth";

export const adminRouter = Router();

// Every route below is admin-only.
adminRouter.use(requireAuth, requireRole("ADMIN"));

const listQuery = z.object({
  status: z.enum(AlumniStatus).optional(),
  q: z.string().trim().max(100).optional(),
  ...pageQuery,
});

const idParams = z.object({ id: z.string() });

const decisionBody = z
  .object({
    decision: z.enum(["VERIFIED", "REJECTED"]),
    reason: z.string().trim().max(500).optional(),
  })
  .refine((b) => b.decision === "VERIFIED" || !!b.reason, {
    message: "A reason is required when rejecting",
    path: ["reason"],
  });

async function findAlumni(id: string) {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user || user.role !== "ALUMNI") throw new HttpError(404, "NOT_FOUND", "Alumni not found");
  return user;
}

adminRouter.get("/alumni", async (req, res) => {
  const query = parse(listQuery, req.query);
  const where: Prisma.UserWhereInput = {
    role: "ALUMNI",
    alumniStatus: query.status,
    OR: query.q
      ? [
          { name: { contains: query.q, mode: "insensitive" } },
          { email: { contains: query.q, mode: "insensitive" } },
        ]
      : undefined,
  };

  const [users, total] = await prisma.$transaction([
    // Oldest first, so the queue is handled in the order people asked.
    prisma.user.findMany({ where, include: { profile: true }, orderBy: [{ updatedAt: "asc" }, { id: "asc" }], ...toSkipTake(query) }),
    prisma.user.count({ where }),
  ]);
  const items = users.map((u) => ({
    ...toPublicUser(u),
    hasProof: !!u.proofPath,
    classYear: u.profile?.classYear ?? null,
    company: u.profile?.company ?? null,
  }));
  res.json(paginated(items, total, query));
});

adminRouter.get("/alumni/:id/proof", async (req, res) => {
  const { id } = parse(idParams, req.params);
  const user = await findAlumni(id);
  if (!user.proofPath) throw new HttpError(404, "NOT_FOUND", "This alumni has not uploaded proof");
  await sendFile(res, user.proofPath);
});

adminRouter.patch("/alumni/:id", async (req, res) => {
  const { id } = parse(idParams, req.params);
  const body = parse(decisionBody, req.body);
  const user = await findAlumni(id);
  if (user.alumniStatus !== "PENDING") {
    throw new HttpError(409, "NOT_PENDING", "Only pending verifications can be decided");
  }

  const updated = await prisma.user.update({
    where: { id },
    data: {
      alumniStatus: body.decision,
      rejectionReason: body.decision === "REJECTED" ? body.reason : null,
    },
  });
  await audit(req, "ALUMNI_DECISION", { target: { type: "user", id }, details: { decision: body.decision } });

  await sendMail(
    body.decision === "VERIFIED"
      ? {
          to: updated.email,
          subject: "Your TCancy alumni account is verified",
          text: `Hi ${updated.name},\n\nYour proof was accepted. You can now post job openings on TCancy.`,
        }
      : {
          to: updated.email,
          subject: "Your TCancy alumni verification was rejected",
          text: `Hi ${updated.name},\n\nYour proof was not accepted.\nReason: ${body.reason}\n\nYou can upload a new proof from your profile.`,
        },
  );

  res.json({ user: toPublicUser(updated) });
});

// ---- Every account ----

const usersQuery = z.object({
  role: z.enum(Role).optional(),
  status: z.enum(UserStatus).optional(),
  q: z.string().trim().max(100).optional(),
  ...pageQuery,
});

const userStatusBody = z.object({ status: z.enum(UserStatus) });

adminRouter.get("/users", async (req, res) => {
  const query = parse(usersQuery, req.query);
  const where: Prisma.UserWhereInput = {
    role: query.role,
    status: query.status,
    OR: query.q
      ? [
          { name: { contains: query.q, mode: "insensitive" } },
          { email: { contains: query.q, mode: "insensitive" } },
        ]
      : undefined,
  };
  const [users, total] = await prisma.$transaction([
    prisma.user.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], ...toSkipTake(query) }),
    prisma.user.count({ where }),
  ]);
  res.json(paginated(users.map(toPublicUser), total, query));
});

adminRouter.patch("/users/:id/status", async (req, res) => {
  const { id } = parse(idParams, req.params);
  const { status } = parse(userStatusBody, req.body);
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new HttpError(404, "NOT_FOUND", "User not found");
  // Admins cannot lock each other (or themselves) out.
  if (user.role === "ADMIN") throw new HttpError(403, "FORBIDDEN", "Admin accounts cannot be suspended");
  if (user.status === status) {
    res.json({ user: toPublicUser(user) });
    return;
  }

  const [updated] = await prisma.$transaction([
    prisma.user.update({ where: { id }, data: { status } }),
    // Suspending ends every session. The access token stops working too, because requireAuth reads the status.
    ...(status === "SUSPENDED"
      ? [prisma.refreshToken.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } })]
      : []),
  ]);
  await audit(req, "USER_STATUS", { target: { type: "user", id }, details: { status } });

  await sendMail(
    status === "SUSPENDED"
      ? {
          to: updated.email,
          subject: "Your TCancy account is suspended",
          text: `Hi ${updated.name},\n\nAn admin suspended your TCancy account. You cannot log in until it is reactivated.`,
        }
      : {
          to: updated.email,
          subject: "Your TCancy account is active again",
          text: `Hi ${updated.name},\n\nAn admin reactivated your TCancy account. You can log in again.`,
        },
  );
  res.json({ user: toPublicUser(updated) });
});

// ---- Audit log (read only: there is no endpoint to change or delete rows) ----

const auditQuery = z.object({
  action: z.enum(AUDIT_ACTIONS).optional(),
  // Whole days, both included.
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  ...pageQuery,
});

adminRouter.get("/audit-logs", async (req, res) => {
  const query = parse(auditQuery, req.query);
  const dayAfter = (d: string) => new Date(new Date(d).getTime() + 24 * 60 * 60 * 1000);
  const where: Prisma.AuditLogWhereInput = {
    action: query.action,
    createdAt: {
      gte: query.from ? new Date(query.from) : undefined,
      lt: query.to ? dayAfter(query.to) : undefined,
    },
  };
  const [rows, total] = await prisma.$transaction([
    prisma.auditLog.findMany({
      where,
      include: { actor: { select: { id: true, name: true, email: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...toSkipTake(query),
    }),
    prisma.auditLog.count({ where }),
  ]);
  const items = rows.map((r) => ({
    id: r.id,
    action: r.action,
    actor: r.actor,
    actorRole: r.actorRole,
    targetType: r.targetType,
    targetId: r.targetId,
    ip: r.ip,
    details: r.details,
    createdAt: r.createdAt,
  }));
  res.json(paginated(items, total, query));
});

// ---- Overview numbers for the admin home page ----

// groupBy leaves out values without rows, so they are filled in with 0.
function fill<K extends string>(keys: Record<string, K>, rows: { key: K; count: number }[]) {
  return Object.fromEntries(Object.values(keys).map((k) => [k, rows.find((r) => r.key === k)?.count ?? 0])) as Record<K, number>;
}

adminRouter.get("/overview", async (_req, res) => {
  const [users, jobs, applications, pendingAlumni, pendingTestimonials] = await Promise.all([
    prisma.user.groupBy({ by: ["role", "status"], _count: true }),
    prisma.job.groupBy({ by: ["status"], _count: true }),
    prisma.application.groupBy({ by: ["status"], _count: true }),
    prisma.user.count({ where: { role: "ALUMNI", alumniStatus: "PENDING" } }),
    prisma.testimonial.count({ where: { status: "PENDING" } }),
  ]);
  const sum = (pick: (u: (typeof users)[number]) => boolean) => users.filter(pick).reduce((n, u) => n + u._count, 0);
  res.json({
    users: {
      byRole: Object.fromEntries(Object.values(Role).map((r) => [r, sum((u) => u.role === r)])),
      suspended: sum((u) => u.status === "SUSPENDED"),
    },
    jobs: fill(JobStatus, jobs.map((j) => ({ key: j.status, count: j._count }))),
    applications: fill(ApplicationStatus, applications.map((a) => ({ key: a.status, count: a._count }))),
    pendingAlumni,
    pendingTestimonials,
  });
});

// ---- Testimonial moderation ----

const testimonialsQuery = z.object({ status: z.enum(TestimonialStatus).optional(), ...pageQuery });
const moderateBody = z.object({ status: z.enum(["APPROVED", "HIDDEN"]) });

adminRouter.get("/testimonials", async (req, res) => {
  const query = parse(testimonialsQuery, req.query);
  const where: Prisma.TestimonialWhereInput = { status: query.status };
  const [rows, total] = await prisma.$transaction([
    // Oldest first, like the alumni queue.
    prisma.testimonial.findMany({ where, include: testimonialInclude, orderBy: [{ createdAt: "asc" }, { id: "asc" }], ...toSkipTake(query) }),
    prisma.testimonial.count({ where }),
  ]);
  res.json(paginated(rows.map(toTestimonial), total, query));
});

adminRouter.patch("/testimonials/:id", async (req, res) => {
  const { id } = parse(idParams, req.params);
  const { status } = parse(moderateBody, req.body);
  const exists = await prisma.testimonial.findUnique({ where: { id } });
  if (!exists) throw new HttpError(404, "NOT_FOUND", "Testimonial not found");
  const testimonial = await prisma.testimonial.update({ where: { id }, data: { status }, include: testimonialInclude });
  await audit(req, "TESTIMONIAL_MODERATE", { target: { type: "testimonial", id }, details: { status } });
  res.json({ testimonial: toTestimonial(testimonial) });
});
