import request from "supertest";
import { app } from "../src/app";
import type { ApplicationStatus } from "../src/generated/prisma/client";
import { prisma } from "../src/lib/prisma";
import { createDocument, createJob, createUser, createUserAndLogin, resetDb } from "./helpers";

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const content = "TCancy helped me land my first internship at a great company.";

// An applicant (logged in) with one application in the given status.
async function applicantWith(status: ApplicationStatus, name = "Budi Santoso") {
  const alumni = await createUser("ALUMNI");
  const job = await createJob(alumni.id, { company: "Acme" });
  const { user, token } = await createUserAndLogin("APPLICANT", { name });
  const cv = await createDocument(user.id);
  const application = await prisma.application.create({ data: { jobId: job.id, applicantId: user.id, cvDocumentId: cv.id, status } });
  return { user, token, application };
}

describe("POST /testimonials", () => {
  it("creates a pending testimonial for an accepted application (201)", async () => {
    const { token, application } = await applicantWith("ACCEPTED");
    const res = await request(app).post("/testimonials").set(auth(token)).send({ applicationId: application.id, content, showName: true });
    expect(res.status).toBe(201);
    expect(res.body.testimonial).toMatchObject({ status: "PENDING", showName: true, applicationId: application.id });
  });

  it("refuses an application that is not accepted (409)", async () => {
    const { token, application } = await applicantWith("REVIEWED");
    const res = await request(app).post("/testimonials").set(auth(token)).send({ applicationId: application.id, content });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("NOT_ACCEPTED");
  });

  it("refuses a second one for the same application (409)", async () => {
    const { token, application } = await applicantWith("ACCEPTED");
    await request(app).post("/testimonials").set(auth(token)).send({ applicationId: application.id, content });
    const res = await request(app).post("/testimonials").set(auth(token)).send({ applicationId: application.id, content });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("ALREADY_EXISTS");
  });

  it("treats someone else's application as missing (404) and checks the length (400)", async () => {
    const { application } = await applicantWith("ACCEPTED");
    const { token } = await createUserAndLogin("APPLICANT");
    expect((await request(app).post("/testimonials").set(auth(token)).send({ applicationId: application.id, content })).status).toBe(404);
    expect((await request(app).post("/testimonials").set(auth(token)).send({ applicationId: application.id, content: "short" })).status).toBe(400);
  });

  it("is for applicants only (403)", async () => {
    const { token } = await createUserAndLogin("ALUMNI");
    expect((await request(app).post("/testimonials").set(auth(token)).send({ applicationId: "x", content })).status).toBe(403);
  });
});

describe("GET /testimonials (public)", () => {
  it("shows approved ones only, with the name and company only when allowed", async () => {
    const named = await applicantWith("ACCEPTED", "Budi Santoso");
    const anonymous = await applicantWith("ACCEPTED", "Sari Dewi");
    const pending = await applicantWith("ACCEPTED", "Tono");
    const base = { content, status: "APPROVED" as const };
    await prisma.testimonial.create({ data: { ...base, applicationId: named.application.id, userId: named.user.id, showName: true } });
    await prisma.testimonial.create({ data: { ...base, applicationId: anonymous.application.id, userId: anonymous.user.id } });
    await prisma.testimonial.create({
      data: { content, applicationId: pending.application.id, userId: pending.user.id, showName: true },
    });

    const res = await request(app).get("/testimonials");
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(2);
    expect(res.body.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "Budi", company: "Acme" }),
        expect.objectContaining({ name: null, company: null }),
      ]),
    );
    expect(JSON.stringify(res.body)).not.toContain("Tono");
  });
});

describe("own testimonials", () => {
  it("lists and deletes only your own", async () => {
    const mine = await applicantWith("ACCEPTED");
    const other = await applicantWith("ACCEPTED", "Other");
    const t = await prisma.testimonial.create({ data: { content, applicationId: mine.application.id, userId: mine.user.id } });

    const list = await request(app).get("/me/testimonials").set(auth(mine.token));
    expect(list.body.items.map((x: { id: string }) => x.id)).toEqual([t.id]);

    expect((await request(app).delete(`/testimonials/${t.id}`).set(auth(other.token))).status).toBe(404);
    expect((await request(app).delete(`/testimonials/${t.id}`).set(auth(mine.token))).status).toBe(200);
    expect(await prisma.testimonial.count()).toBe(0);
  });
});

describe("admin moderation", () => {
  it("lists by status and approves (200)", async () => {
    const { token } = await createUserAndLogin("ADMIN");
    const a = await applicantWith("ACCEPTED");
    const t = await prisma.testimonial.create({ data: { content, applicationId: a.application.id, userId: a.user.id } });

    const queue = await request(app).get("/admin/testimonials?status=PENDING").set(auth(token));
    expect(queue.body.items.map((x: { id: string }) => x.id)).toEqual([t.id]);

    const res = await request(app).patch(`/admin/testimonials/${t.id}`).set(auth(token)).send({ status: "APPROVED" });
    expect(res.status).toBe(200);
    expect((await request(app).get("/testimonials")).body.items).toHaveLength(1);

    await request(app).patch(`/admin/testimonials/${t.id}`).set(auth(token)).send({ status: "HIDDEN" });
    expect((await request(app).get("/testimonials")).body.items).toHaveLength(0);
  });

  it("answers 404 for an unknown id, 400 for a bad status, 403 for non-admins", async () => {
    const { token } = await createUserAndLogin("ADMIN");
    expect((await request(app).patch("/admin/testimonials/nope").set(auth(token)).send({ status: "APPROVED" })).status).toBe(404);
    expect((await request(app).patch("/admin/testimonials/nope").set(auth(token)).send({ status: "PENDING" })).status).toBe(400);
    const { token: applicant } = await createUserAndLogin("APPLICANT");
    expect((await request(app).get("/admin/testimonials").set(auth(applicant))).status).toBe(403);
  });
});
