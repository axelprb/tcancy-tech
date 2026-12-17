import { Router } from "express";
import { z } from "zod";
import { AlumniStatus, type Prisma } from "../generated/prisma/client";
import { HttpError, parse } from "../lib/errors";
import { sendMail } from "../lib/mailer";
import { pageQuery, paginated, toSkipTake } from "../lib/pagination";
import { prisma } from "../lib/prisma";
import { toPublicUser } from "../lib/users";
import { requireAuth, requireRole } from "../middleware/auth";
import { absolutePath } from "../middleware/upload";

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
  res.sendFile(absolutePath(user.proofPath));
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
