import request from "supertest";
import { app } from "../src/app";
import { outbox } from "../src/lib/mailer";
import { prisma } from "../src/lib/prisma";
import { createDocument, createJob, createUser, createUserAndLogin, fakePdf, resetDb, storedFiles } from "./helpers";

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

async function uploadCv(token: string, cv = fakePdf()) {
  const res = await request(app)
    .post("/me/documents/cv")
    .set(auth(token))
    .attach("file", cv, { filename: "cv.pdf", contentType: "application/pdf" });
  return res.body.document?.id as string;
}

// Uploads a CV and applies with it.
async function apply(token: string, jobId: string, cv = fakePdf(), coverNote = "I would love to join") {
  const cvDocumentId = await uploadCv(token, cv);
  return request(app).post(`/jobs/${jobId}/applications`).set(auth(token)).send({ cvDocumentId, coverNote });
}

// An alumni with one open job, plus a logged-in applicant.
async function setup() {
  const owner = await createUserAndLogin("ALUMNI");
  const job = await createJob(owner.user.id, { title: "Backend Intern", company: "Acme" });
  const applicant = await createUserAndLogin("APPLICANT");
  return { owner, job, applicant };
}

// The same, with the applicant already applied.
async function setupApplied() {
  const s = await setup();
  const res = await apply(s.applicant.token, s.job.id);
  outbox.length = 0;
  return { ...s, applicationId: res.body.application.id as string };
}

describe("POST /jobs/:id/applications", () => {
  it("applies with a CV and emails the job owner (201)", async () => {
    const { owner, job, applicant } = await setup();

    const res = await apply(applicant.token, job.id);

    expect(res.status).toBe(201);
    expect(res.body.application).toMatchObject({
      status: "SUBMITTED",
      coverNote: "I would love to join",
      job: { id: job.id, title: "Backend Intern" },
      applicant: { id: applicant.user.id },
    });
    expect(outbox).toEqual([expect.objectContaining({ to: owner.user.email, subject: "New application for Backend Intern" })]);
  });

  it("rejects applying twice to the same job (409)", async () => {
    const { job, applicant } = await setup();
    await apply(applicant.token, job.id);

    const res = await apply(applicant.token, job.id);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("ALREADY_APPLIED");
  });

  it("rejects a closed job (400)", async () => {
    const owner = await createUser("ALUMNI");
    const job = await createJob(owner.id, { status: "CLOSED" });
    const { token } = await createUserAndLogin("APPLICANT");

    const res = await apply(token, job.id);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("JOB_CLOSED");
  });

  it("rejects a job whose deadline has passed (400)", async () => {
    const owner = await createUser("ALUMNI");
    const job = await createJob(owner.id);
    await prisma.job.update({ where: { id: job.id }, data: { deadline: new Date("2020-01-01") } });
    const { token } = await createUserAndLogin("APPLICANT");

    const res = await apply(token, job.id);
    expect(res.status).toBe(400);
  });

  it("returns 404 for a job that does not exist", async () => {
    const { token } = await createUserAndLogin("APPLICANT");
    const res = await apply(token, "00000000-0000-0000-0000-000000000000");
    expect(res.status).toBe(404);
  });

  it("attaches a video, and rejects documents of someone else or of the wrong type (400)", async () => {
    const { job, applicant } = await setup();
    const other = await createUser("APPLICANT");
    const cv = await createDocument(applicant.user.id, "CV");
    const video = await createDocument(applicant.user.id, "VIDEO");
    const foreign = await createDocument(other.id, "CV");
    const send = (body: object) => request(app).post(`/jobs/${job.id}/applications`).set(auth(applicant.token)).send(body);

    for (const [body, field] of [
      [{}, "cvDocumentId"],
      [{ cvDocumentId: foreign.id }, "cvDocumentId"],
      [{ cvDocumentId: video.id }, "cvDocumentId"],
      [{ cvDocumentId: cv.id, videoDocumentId: cv.id }, "videoDocumentId"],
    ] as const) {
      const res = await send(body);
      expect(res.status).toBe(400);
      expect(res.body.error.details[0].path).toBe(field);
    }

    const ok = await send({ cvDocumentId: cv.id, videoDocumentId: video.id });
    expect(ok.status).toBe(201);
    expect(ok.body.application.hasVideo).toBe(true);
  });

  it("rejects a cover note longer than 2000 characters (400)", async () => {
    const { job, applicant } = await setup();
    const res = await apply(applicant.token, job.id, fakePdf(), "x".repeat(2001));

    expect(res.status).toBe(400);
  });

  it("rejects an alumni trying to apply (403)", async () => {
    const { owner, job } = await setup();
    const res = await apply(owner.token, job.id);
    expect(res.status).toBe(403);
  });

  it("rejects a request without a token (401)", async () => {
    const { job } = await setup();
    const res = await request(app)
      .post(`/jobs/${job.id}/applications`)
      .send({ cvDocumentId: "x" });
    expect(res.status).toBe(401);
  });
});

describe("GET /jobs/:id/applications", () => {
  it("lets the job owner list applicants with a status filter and pagination (200)", async () => {
    const { owner, job, applicant } = await setup();
    await apply(applicant.token, job.id);
    const second = await createUserAndLogin("APPLICANT");
    const secondApp = await apply(second.token, job.id);
    await prisma.application.update({ where: { id: secondApp.body.application.id }, data: { status: "REVIEWED" } });

    const all = await request(app).get(`/jobs/${job.id}/applications`).set(auth(owner.token));
    expect(all.status).toBe(200);
    expect(all.body.total).toBe(2);
    expect(all.body.items[0].applicant).toMatchObject({ id: applicant.user.id, email: applicant.user.email });

    const reviewed = await request(app).get(`/jobs/${job.id}/applications?status=REVIEWED&limit=1`).set(auth(owner.token));
    expect(reviewed.body).toMatchObject({ total: 1, limit: 1 });
    expect(reviewed.body.items[0].applicant.id).toBe(second.user.id);
  });

  it("rejects another alumni (403)", async () => {
    const { job } = await setup();
    const { token } = await createUserAndLogin("ALUMNI");

    const res = await request(app).get(`/jobs/${job.id}/applications`).set(auth(token));
    expect(res.status).toBe(403);
  });

  it("returns 404 for a job that does not exist", async () => {
    const { token } = await createUserAndLogin("ALUMNI");
    const res = await request(app).get("/jobs/00000000-0000-0000-0000-000000000000/applications").set(auth(token));
    expect(res.status).toBe(404);
  });
});

describe("PATCH /applications/:id/status", () => {
  it("lets the job owner accept and emails the applicant (200)", async () => {
    const { owner, applicant, applicationId } = await setupApplied();

    const res = await request(app)
      .patch(`/applications/${applicationId}/status`)
      .set(auth(owner.token))
      .send({ status: "ACCEPTED" });

    expect(res.status).toBe(200);
    expect(res.body.application.status).toBe("ACCEPTED");
    expect(outbox).toHaveLength(1);
    expect(outbox[0]).toMatchObject({ to: applicant.user.email });
    expect(outbox[0].text).toContain("accepted");
  });

  it("does not email again when the status does not change (200)", async () => {
    const { owner, applicationId } = await setupApplied();
    await request(app).patch(`/applications/${applicationId}/status`).set(auth(owner.token)).send({ status: "REVIEWED" });

    const res = await request(app).patch(`/applications/${applicationId}/status`).set(auth(owner.token)).send({ status: "REVIEWED" });

    expect(res.status).toBe(200);
    expect(outbox).toHaveLength(1);
  });

  it("saves the note in the history and sends it in the email (200)", async () => {
    const { owner, applicant, applicationId } = await setupApplied();
    const patch = (body: object) => request(app).patch(`/applications/${applicationId}/status`).set(auth(owner.token)).send(body);
    await patch({ status: "REVIEWED" });
    await patch({ status: "ACCEPTED", note: "  Interview on Monday  " });

    const res = await request(app).get(`/applications/${applicationId}`).set(auth(applicant.token));

    expect(res.body.application.history).toMatchObject([
      { fromStatus: "SUBMITTED", toStatus: "REVIEWED", note: null },
      { fromStatus: "REVIEWED", toStatus: "ACCEPTED", note: "Interview on Monday" },
    ]);
    expect(outbox[0].text).not.toContain("Note from");
    expect(outbox[1].text).toContain("Interview on Monday");
  });

  it.each([
    ["SUBMITTED", "REVIEWED", 200],
    ["SUBMITTED", "ACCEPTED", 200],
    ["SUBMITTED", "REJECTED", 200],
    ["REVIEWED", "ACCEPTED", 200],
    ["REVIEWED", "REJECTED", 200],
    ["ACCEPTED", "REVIEWED", 200],
    ["ACCEPTED", "REJECTED", 200],
    ["REJECTED", "REVIEWED", 409],
    ["REJECTED", "ACCEPTED", 409],
  ] as const)("moves %s to %s (%i)", async (from, to, expected) => {
    const { owner, applicationId } = await setupApplied();
    await prisma.application.update({ where: { id: applicationId }, data: { status: from } });

    const res = await request(app).patch(`/applications/${applicationId}/status`).set(auth(owner.token)).send({ status: to });

    expect(res.status).toBe(expected);
    if (expected === 409) expect(res.body.error.code).toBe("INVALID_TRANSITION");
    expect(await prisma.applicationStatusHistory.count()).toBe(expected === 200 ? 1 : 0);
    expect(outbox).toHaveLength(expected === 200 ? 1 : 0);
  });

  it("lets only one of two simultaneous changes win", async () => {
    const { owner, applicationId } = await setupApplied();
    const patch = (status: string) =>
      request(app).patch(`/applications/${applicationId}/status`).set(auth(owner.token)).send({ status });

    await Promise.all([patch("ACCEPTED"), patch("REJECTED")]);

    const { status } = await prisma.application.findUniqueOrThrow({ where: { id: applicationId } });
    const history = await prisma.applicationStatusHistory.findMany({ orderBy: { createdAt: "asc" } });
    // Whatever the timing, the history is one unbroken chain that ends at the current status.
    expect(history[0].fromStatus).toBe("SUBMITTED");
    expect(history.at(-1)!.toStatus).toBe(status);
    if (history[1]) expect(history[1].fromStatus).toBe(history[0].toStatus);
  });

  it("rejects a note over 500 characters (400)", async () => {
    const { owner, applicationId } = await setupApplied();
    const res = await request(app)
      .patch(`/applications/${applicationId}/status`)
      .set(auth(owner.token))
      .send({ status: "REVIEWED", note: "a".repeat(501) });
    expect(res.status).toBe(400);
  });

  it("rejects an alumni who does not own the job (403)", async () => {
    const { applicationId } = await setupApplied();
    const { token } = await createUserAndLogin("ALUMNI");

    const res = await request(app).patch(`/applications/${applicationId}/status`).set(auth(token)).send({ status: "ACCEPTED" });
    expect(res.status).toBe(403);
  });

  it("rejects the applicant changing their own status (403)", async () => {
    const { applicant, applicationId } = await setupApplied();
    const res = await request(app).patch(`/applications/${applicationId}/status`).set(auth(applicant.token)).send({ status: "ACCEPTED" });
    expect(res.status).toBe(403);
  });

  it("rejects an invalid status (400)", async () => {
    const { owner, applicationId } = await setupApplied();
    const res = await request(app).patch(`/applications/${applicationId}/status`).set(auth(owner.token)).send({ status: "SUBMITTED" });
    expect(res.status).toBe(400);
  });

  it("returns 404 for an application that does not exist", async () => {
    const { token } = await createUserAndLogin("ALUMNI");
    const res = await request(app)
      .patch("/applications/00000000-0000-0000-0000-000000000000/status")
      .set(auth(token))
      .send({ status: "ACCEPTED" });
    expect(res.status).toBe(404);
  });
});

describe("GET /applications/:id and /applications/:id/cv", () => {
  it("lets the applicant and the job owner see the application and download the CV (200)", async () => {
    const s = await setup();
    const cv = fakePdf(700);
    const created = await apply(s.applicant.token, s.job.id, cv);
    const id = created.body.application.id;

    for (const token of [s.applicant.token, s.owner.token]) {
      const detail = await request(app).get(`/applications/${id}`).set(auth(token));
      expect(detail.status).toBe(200);
      expect(detail.body.application.id).toBe(id);

      const file = await request(app).get(`/applications/${id}/cv`).set(auth(token)).buffer(true);
      expect(file.status).toBe(200);
      expect(file.headers["content-type"]).toBe("application/pdf");
      expect(Buffer.compare(file.body, cv)).toBe(0);
    }
  });

  it("hides the application and CV from anyone else (403)", async () => {
    const { applicationId } = await setupApplied();
    const { token } = await createUserAndLogin("APPLICANT");

    expect((await request(app).get(`/applications/${applicationId}`).set(auth(token))).status).toBe(403);
    expect((await request(app).get(`/applications/${applicationId}/cv`).set(auth(token))).status).toBe(403);
  });

  it("returns 404 for an application that does not exist", async () => {
    const { token } = await createUserAndLogin("APPLICANT");
    const res = await request(app).get("/applications/00000000-0000-0000-0000-000000000000").set(auth(token));
    expect(res.status).toBe(404);
  });
});

describe("GET /me/applications", () => {
  it("lists only my applications, newest first, with a status filter (200)", async () => {
    const owner = await createUser("ALUMNI");
    const jobA = await createJob(owner.id, { title: "Job A" });
    const jobB = await createJob(owner.id, { title: "Job B" });
    const me = await createUserAndLogin("APPLICANT");
    const other = await createUserAndLogin("APPLICANT");
    await apply(me.token, jobA.id);
    const b = await apply(me.token, jobB.id);
    await apply(other.token, jobA.id);
    await prisma.application.update({ where: { id: b.body.application.id }, data: { status: "ACCEPTED" } });

    const all = await request(app).get("/me/applications").set(auth(me.token));
    expect(all.status).toBe(200);
    expect(all.body.items.map((a: { job: { title: string } }) => a.job.title)).toEqual(["Job B", "Job A"]);

    const accepted = await request(app).get("/me/applications?status=ACCEPTED").set(auth(me.token));
    expect(accepted.body.items.map((a: { job: { title: string } }) => a.job.title)).toEqual(["Job B"]);
  });

  it("filters by job, without showing other people's applications (200)", async () => {
    const owner = await createUser("ALUMNI");
    const jobA = await createJob(owner.id, { title: "Job A" });
    const jobB = await createJob(owner.id, { title: "Job B" });
    const me = await createUserAndLogin("APPLICANT");
    const other = await createUserAndLogin("APPLICANT");
    await apply(me.token, jobA.id);
    await apply(other.token, jobB.id);

    const applied = await request(app).get(`/me/applications?jobId=${jobA.id}`).set(auth(me.token));
    const notApplied = await request(app).get(`/me/applications?jobId=${jobB.id}`).set(auth(me.token));

    expect(applied.body.items.map((a: { job: { title: string } }) => a.job.title)).toEqual(["Job A"]);
    expect(notApplied.body).toMatchObject({ items: [], total: 0 });
  });

  it("rejects an alumni (403)", async () => {
    const { token } = await createUserAndLogin("ALUMNI");
    const res = await request(app).get("/me/applications").set(auth(token));
    expect(res.status).toBe(403);
  });
});

describe("DELETE /jobs/:id with applications", () => {
  it("deletes the applications but keeps the applicants' CVs (200)", async () => {
    const { owner, job } = await setupApplied();

    const res = await request(app).delete(`/jobs/${job.id}`).set(auth(owner.token));

    expect(res.status).toBe(200);
    expect(await prisma.application.count()).toBe(0);
    expect(storedFiles("cvs")).toHaveLength(1);
  });
});

describe("DELETE /me/applications/:id (withdraw)", () => {
  it("withdraws a submitted application and keeps the CV (200)", async () => {
    const { applicant, applicationId } = await setupApplied();

    const res = await request(app).delete(`/me/applications/${applicationId}`).set(auth(applicant.token));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: applicationId, deleted: true });
    expect(await prisma.application.count()).toBe(0);
    expect(storedFiles("cvs")).toHaveLength(1);
  });

  it("refuses once the owner has processed it (409)", async () => {
    const { applicant, applicationId } = await setupApplied();
    await prisma.application.update({ where: { id: applicationId }, data: { status: "REVIEWED" } });

    const res = await request(app).delete(`/me/applications/${applicationId}`).set(auth(applicant.token));
    expect(res.status).toBe(409);
  });

  it("rejects another applicant (403)", async () => {
    const { applicationId } = await setupApplied();
    const { token } = await createUserAndLogin("APPLICANT");

    const res = await request(app).delete(`/me/applications/${applicationId}`).set(auth(token));
    expect(res.status).toBe(403);
    expect(await prisma.application.count()).toBe(1);
  });

  it("returns 404 for an application that does not exist", async () => {
    const { token } = await createUserAndLogin("APPLICANT");
    const res = await request(app).delete("/me/applications/00000000-0000-0000-0000-000000000000").set(auth(token));
    expect(res.status).toBe(404);
  });
});
