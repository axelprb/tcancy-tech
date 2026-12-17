import request from "supertest";
import { app } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { createDocument, createJob, createSkills, createUser, createUserAndLogin, resetDb } from "./helpers";

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const get = (path: string, token: string) => request(app).get(path).set(auth(token));
const DAY = 24 * 60 * 60 * 1000;

// An applicant with two skills, and an alumni to own the jobs.
async function setup(profile: object = {}) {
  const skills = await createSkills("Node.js", "SQL", "Figma");
  const [node, sql] = skills;
  const applicant = await createUserAndLogin("APPLICANT");
  await request(app)
    .put("/me/profile")
    .set(auth(applicant.token))
    .send({ name: "Budi", skillIds: [node.id, sql.id], ...profile });
  const owner = await createUserAndLogin("ALUMNI");
  return { skills, applicant, owner };
}

async function apply(jobId: string, applicantId: string, data: object = {}) {
  const cv = await createDocument(applicantId);
  return prisma.application.create({ data: { jobId, applicantId, cvDocumentId: cv.id, ...data } });
}

describe("GET /me/matches", () => {
  it("ranks by shared skills, then preferences, then newest (200)", async () => {
    const { skills, applicant, owner } = await setup({ preferredType: "INTERNSHIP", preferredLocation: "surabaya" });
    const [node, sql, figma] = skills;
    const job = (title: string, skillIds: number[], data: Parameters<typeof createJob>[1] = {}) =>
      createJob(owner.user.id, { title, skillIds, location: "Jakarta", ...data });
    await job("one skill, old", [node.id], { createdAt: new Date(Date.now() - 3 * DAY) });
    await job("one skill, new", [node.id]);
    await job("one skill, right type and place", [sql.id], {
      type: "INTERNSHIP",
      location: "Kota Surabaya",
      createdAt: new Date(Date.now() - 9 * DAY),
    });
    await job("two skills", [node.id, sql.id, figma.id], { createdAt: new Date(Date.now() - 9 * DAY) });
    await job("no shared skill", [figma.id]);

    const res = await get("/me/matches", applicant.token);

    expect(res.status).toBe(200);
    expect(res.body.items.map((j: { title: string }) => j.title)).toEqual([
      "two skills",
      "one skill, right type and place",
      "one skill, new",
      "one skill, old",
    ]);
    expect(res.body.items[0].matchedSkills).toEqual([node, sql]);
    expect((await get("/me/matches?limit=1", applicant.token)).body.items).toHaveLength(1);
  });

  it("leaves out jobs that are closed, past the deadline or already applied to", async () => {
    const { skills, applicant, owner } = await setup();
    const skillIds = [skills[0].id];
    const today = new Date(new Date().toISOString().slice(0, 10));
    await createJob(owner.user.id, { title: "closed", skillIds, status: "CLOSED" });
    await createJob(owner.user.id, { title: "expired", skillIds, deadline: new Date(today.getTime() - DAY) });
    await createJob(owner.user.id, { title: "closes today", skillIds, deadline: today });
    const applied = await createJob(owner.user.id, { title: "applied", skillIds });
    await apply(applied.id, applicant.user.id);

    const res = await get("/me/matches", applicant.token);
    expect(res.body.items.map((j: { title: string }) => j.title)).toEqual(["closes today"]);
  });

  it("is empty without skills, and rejects alumni (403) and a limit over 20 (400)", async () => {
    const owner = await createUserAndLogin("ALUMNI");
    const [skill] = await createSkills("SQL");
    await createJob(owner.user.id, { skillIds: [skill.id] });
    const { token } = await createUserAndLogin("APPLICANT");

    expect((await get("/me/matches", token)).body).toEqual({ items: [] });
    expect((await get("/me/matches?limit=21", token)).status).toBe(400);
    expect((await get("/me/matches", owner.token)).status).toBe(403);
  });
});

describe("GET /me/dashboard", () => {
  it("counts only the caller's data, for both roles (200)", async () => {
    const owner = await createUserAndLogin("ALUMNI");
    const applicant = await createUserAndLogin("APPLICANT");
    const other = await createUser("APPLICANT");
    const otherOwner = await createUser("ALUMNI");
    const open = await createJob(owner.user.id);
    const closed = await createJob(owner.user.id, { status: "CLOSED" });
    const foreign = await createJob(otherOwner.id);
    await apply(open.id, applicant.user.id);
    await apply(closed.id, applicant.user.id, { status: "REJECTED", createdAt: new Date(Date.now() - 8 * DAY) });
    await apply(open.id, other.id, { status: "ACCEPTED" });
    await apply(foreign.id, applicant.user.id, { status: "REVIEWED" });

    const mine = await get("/me/dashboard", applicant.token);
    expect(mine.status).toBe(200);
    expect(mine.body).toEqual({ applications: { SUBMITTED: 1, REVIEWED: 1, ACCEPTED: 0, REJECTED: 1 } });

    expect((await get("/me/dashboard", owner.token)).body).toEqual({
      jobs: { OPEN: 1, CLOSED: 1 },
      applications: { SUBMITTED: 1, REVIEWED: 0, ACCEPTED: 1, REJECTED: 1 },
      newApplications: 2,
    });
  });

  it("rejects a request without a token (401) and an admin (403)", async () => {
    expect((await request(app).get("/me/dashboard")).status).toBe(401);
    const { token } = await createUserAndLogin("ADMIN");
    expect((await get("/me/dashboard", token)).status).toBe(403);
  });
});
