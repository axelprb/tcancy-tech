import { Router } from "express";
import { z } from "zod";
import { Prisma } from "../generated/prisma/client";
import { HttpError, parse } from "../lib/errors";
import { prisma } from "../lib/prisma";
import { testimonialInclude, toPublicTestimonial, toTestimonial } from "../lib/testimonials";
import { requireAuth, requireRole } from "../middleware/auth";

// Admin moderation lives in routes/admin.ts, behind the admin-only guard.
export const testimonialsRouter = Router();

const createBody = z.object({
  applicationId: z.string(),
  content: z.string().trim().min(20, "At least 20 characters").max(1000),
  showName: z.boolean().default(false),
});
const publicQuery = z.object({ limit: z.coerce.number().int().min(1).max(10).default(3) });
const idParams = z.object({ id: z.string() });

// Public: approved ones only, newest first.
testimonialsRouter.get("/testimonials", async (req, res) => {
  const { limit } = parse(publicQuery, req.query);
  const rows = await prisma.testimonial.findMany({
    where: { status: "APPROVED" },
    include: testimonialInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit,
  });
  res.json({ items: rows.map(toPublicTestimonial) });
});

// Only about an accepted application of your own, and once per application. It waits for an admin before it shows.
testimonialsRouter.post("/testimonials", requireAuth, requireRole("APPLICANT"), async (req, res) => {
  const body = parse(createBody, req.body);
  const application = await prisma.application.findUnique({ where: { id: body.applicationId } });
  // Someone else's application gives the same answer as a missing one.
  if (!application || application.applicantId !== req.user!.id) {
    throw new HttpError(404, "NOT_FOUND", "Application not found");
  }
  if (application.status !== "ACCEPTED") {
    throw new HttpError(409, "NOT_ACCEPTED", "You can only write about an accepted application");
  }

  try {
    const testimonial = await prisma.testimonial.create({
      data: { applicationId: application.id, userId: req.user!.id, content: body.content, showName: body.showName },
      include: testimonialInclude,
    });
    res.status(201).json({ testimonial: toTestimonial(testimonial) });
  } catch (err) {
    // The unique applicationId also catches two submits at the same moment.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new HttpError(409, "ALREADY_EXISTS", "You already wrote a testimonial for this application");
    }
    throw err;
  }
});

testimonialsRouter.get("/me/testimonials", requireAuth, requireRole("APPLICANT"), async (req, res) => {
  const rows = await prisma.testimonial.findMany({
    where: { userId: req.user!.id },
    include: testimonialInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  res.json({ items: rows.map(toTestimonial) });
});

testimonialsRouter.delete("/testimonials/:id", requireAuth, requireRole("APPLICANT"), async (req, res) => {
  const { id } = parse(idParams, req.params);
  const { count } = await prisma.testimonial.deleteMany({ where: { id, userId: req.user!.id } });
  if (!count) throw new HttpError(404, "NOT_FOUND", "Testimonial not found");
  res.json({ id, deleted: true });
});
