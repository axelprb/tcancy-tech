import { Router } from "express";
import { z } from "zod";
import { JobType, type Prisma } from "../generated/prisma/client";
import { parse } from "../lib/errors";
import { prisma } from "../lib/prisma";
import { checkSkills } from "../lib/skills";
import { requireAuth, requireRole } from "../middleware/auth";

export const profileRouter = Router();

const profileInclude = {
  profile: true,
  skills: { select: { skill: { select: { id: true, name: true } } }, orderBy: { skill: { name: "asc" } } },
} satisfies Prisma.UserInclude;

type UserWithProfile = Prisma.UserGetPayload<{ include: typeof profileInclude }>;

// Same shape for both roles; fields that do not apply to a role are null. An account without a profile row gets all nulls.
function toProfile(user: UserWithProfile) {
  return {
    name: user.name,
    classYear: user.profile?.classYear ?? null,
    phone: user.profile?.phone ?? null,
    company: user.profile?.company ?? null,
    preferredType: user.profile?.preferredType ?? null,
    preferredLocation: user.profile?.preferredLocation ?? null,
    skills: user.skills.map((s) => s.skill),
  };
}

// Optional text: missing, null and "" all mean "not filled in".
const optionalText = z
  .string()
  .trim()
  .max(150)
  .nullish()
  .transform((v) => v || null);

const baseBody = z.object({
  name: z.string().trim().min(1).max(100),
  classYear: z
    .number()
    .int()
    .min(1980, "Must be 1980 or later")
    .refine((y) => y <= new Date().getFullYear(), "Cannot be in the future")
    .nullable()
    .default(null),
});

const applicantBody = baseBody.extend({
  phone: optionalText.refine((v) => !v || /^\+?[\d ()-]{8,20}$/.test(v), "Not a valid phone number"),
  preferredType: z.enum(JobType).nullable().default(null),
  preferredLocation: optionalText,
  skillIds: z.array(z.number().int().positive()).max(20).default([]),
});

const alumniBody = baseBody.extend({ company: optionalText });

profileRouter.get("/me/profile", requireAuth, requireRole("APPLICANT", "ALUMNI"), async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id }, include: profileInclude });
  res.json({ profile: toProfile(user) });
});

// PUT replaces the whole profile, including the skill list.
profileRouter.put("/me/profile", requireAuth, requireRole("APPLICANT", "ALUMNI"), async (req, res) => {
  const { name, skillIds, ...fields } =
    req.user!.role === "APPLICANT" ? parse(applicantBody, req.body) : { ...parse(alumniBody, req.body), skillIds: [] };
  const skills = await checkSkills(skillIds);

  const user = await prisma.user.update({
    where: { id: req.user!.id },
    data: {
      name,
      profile: { upsert: { create: fields, update: fields } },
      skills: { deleteMany: {}, create: skills.map((skillId) => ({ skillId })) },
    },
    include: profileInclude,
  });
  res.json({ profile: toProfile(user) });
});
