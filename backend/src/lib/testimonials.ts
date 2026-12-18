import type { Prisma } from "../generated/prisma/client";

export const testimonialInclude = {
  user: { select: { name: true } },
  application: { select: { id: true, job: { select: { title: true, company: true } } } },
} satisfies Prisma.TestimonialInclude;

type TestimonialWithRelations = Prisma.TestimonialGetPayload<{ include: typeof testimonialInclude }>;

// The full shape, for the author and for admins.
export function toTestimonial(t: TestimonialWithRelations) {
  return {
    id: t.id,
    content: t.content,
    showName: t.showName,
    status: t.status,
    createdAt: t.createdAt,
    author: t.user.name,
    applicationId: t.application.id,
    job: t.application.job,
  };
}

// The landing page shape: the first name and company only when the author agreed.
export function toPublicTestimonial(t: TestimonialWithRelations) {
  return {
    id: t.id,
    content: t.content,
    name: t.showName ? t.user.name.split(/\s+/)[0] : null,
    company: t.showName ? t.application.job.company : null,
    createdAt: t.createdAt,
  };
}
