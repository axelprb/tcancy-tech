import fs from "node:fs";
import path from "node:path";
import argon2 from "argon2";
import request from "supertest";
import { app } from "../src/app";
import type { AlumniStatus, JobStatus, JobType, Role, WorkMode } from "../src/generated/prisma/client";
import { config } from "../src/config";
import { outbox } from "../src/lib/mailer";
import { prisma } from "../src/lib/prisma";
import { resetRateLimits } from "../src/middleware/rate-limit";

export const PASSWORD = "Password123";

// Empties every table, the upload folder, the email outbox and the rate limit counters, so each test starts clean.
export async function resetDb() {
  await prisma.$executeRawUnsafe(
    "TRUNCATE users, refresh_tokens, jobs, skills, job_skills, applications, audit_logs, testimonials RESTART IDENTITY CASCADE",
  );
  fs.rmSync(config.uploadDir, { recursive: true, force: true });
  outbox.length = 0;
  await resetRateLimits();
}

// Realistic file contents: real magic bytes at the start, padded to the requested size.
export function fakePdf(size = 1024): Buffer {
  return Buffer.concat([Buffer.from("%PDF-1.7\n"), Buffer.alloc(Math.max(0, size - 9), "a")]);
}

export function fakePng(): Buffer {
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(100)]);
}

export function fakeMp4(size = 1024): Buffer {
  return Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from("ftypisom"), Buffer.alloc(Math.max(0, size - 12), "v")]);
}

// Files currently stored in one folder of the local storage.
export function storedFiles(folder: string): string[] {
  const dir = path.join(config.uploadDir, folder);
  return fs.existsSync(dir) ? fs.readdirSync(dir) : [];
}

let counter = 0;

// Inserts a user straight into the database (faster than going through /auth/register).
// Alumni are VERIFIED by default; pass alumniStatus to get a pending or rejected one.
export async function createUser(
  role: Role = "APPLICANT",
  data: { email?: string; name?: string; alumniStatus?: AlumniStatus | null } = {},
) {
  counter += 1;
  return prisma.user.create({
    data: {
      email: data.email ?? `user${counter}@test.local`,
      name: data.name ?? `User ${counter}`,
      role,
      passwordHash: await argon2.hash(PASSWORD),
      alumniStatus: data.alumniStatus !== undefined ? data.alumniStatus : role === "ALUMNI" ? "VERIFIED" : null,
    },
  });
}

// A document row without a real file behind it.
export async function createDocument(userId: string, type: "CV" | "VIDEO" = "CV") {
  counter += 1;
  return prisma.document.create({ data: { userId, type, name: `file${counter}`, path: `test/${counter}` } });
}

export async function createSkills(...names: string[]) {
  return Promise.all(names.map((name) => prisma.skill.create({ data: { name } })));
}

// Inserts a job directly. Pass createdAt to control the newest-first order in list tests.
export async function createJob(
  ownerId: string,
  data: Partial<{
    title: string;
    company: string;
    type: JobType;
    workMode: WorkMode;
    location: string | null;
    description: string;
    deadline: Date | null;
    status: JobStatus;
    createdAt: Date;
    skillIds: number[];
  }> = {},
) {
  const { skillIds = [], ...rest } = data;
  return prisma.job.create({
    data: {
      ownerId,
      title: "Backend Engineer",
      company: "Acme",
      type: "FULL_TIME",
      workMode: "ONSITE",
      location: "Surabaya",
      description: "Build APIs",
      ...rest,
      skills: { create: skillIds.map((skillId) => ({ skillId })) },
    },
  });
}

// Logs in through the real endpoint and returns the access token plus the raw Set-Cookie header.
export async function login(email: string, password = PASSWORD) {
  const res = await request(app).post("/auth/login").send({ email, password });
  if (res.status !== 200) throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { token: res.body.accessToken as string, cookie: res.headers["set-cookie"] as unknown as string[] };
}

// Creates a user and logs in as them.
export async function createUserAndLogin(role: Role = "APPLICANT", data: Parameters<typeof createUser>[1] = {}) {
  const user = await createUser(role, data);
  const { token, cookie } = await login(user.email);
  return { user, token, cookie };
}
