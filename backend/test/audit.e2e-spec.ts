import request from "supertest";
import { app } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { createDocument, createJob, createUser, createUserAndLogin, PASSWORD, resetDb } from "./helpers";

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const actions = async () => (await prisma.auditLog.findMany({ orderBy: { createdAt: "asc" } })).map((r) => r.action);

describe("audit log", () => {
  it("records logins, failed logins and logouts without any secret", async () => {
    const user = await createUser("APPLICANT", { email: "budi@test.local" });
    await request(app).post("/auth/login").send({ email: user.email, password: "Wrong1234" });
    const ok = await request(app).post("/auth/login").send({ email: user.email, password: PASSWORD });
    const cookie = (ok.headers["set-cookie"] as unknown as string[])[0].split(";")[0];
    await request(app).post("/auth/logout").set("Cookie", cookie);

    expect(await actions()).toEqual(["LOGIN_FAILED", "LOGIN", "LOGOUT"]);
    const raw = JSON.stringify(await prisma.auditLog.findMany());
    expect(raw).not.toContain("Wrong1234");
    expect(raw).not.toContain(PASSWORD);
    expect(raw).not.toContain("budi@test.local");
    expect(raw).not.toContain(ok.body.accessToken);
  });

  it("records register, job changes, applying and status changes, but never the note", async () => {
    await request(app).post("/auth/register").send({ email: "a@test.local", name: "A", password: "Secret123", role: "APPLICANT" });
    const { token: alumni } = await createUserAndLogin("ALUMNI");
    const created = await request(app)
      .post("/jobs")
      .set(auth(alumni))
      .send({ title: "Dev", company: "Acme", type: "FULL_TIME", workMode: "REMOTE", description: "Code" });
    const { user, token } = await createUserAndLogin("APPLICANT");
    const cv = await createDocument(user.id);
    const applied = await request(app).post(`/jobs/${created.body.job.id}/applications`).set(auth(token)).send({ cvDocumentId: cv.id });
    await request(app)
      .patch(`/applications/${applied.body.application.id}/status`)
      .set(auth(alumni))
      .send({ status: "REVIEWED", note: "secret note for the applicant" });

    const rows = await prisma.auditLog.findMany();
    expect(rows.map((r) => r.action)).toEqual(
      expect.arrayContaining(["REGISTER", "JOB_CREATE", "APPLICATION_CREATE", "APPLICATION_STATUS"]),
    );
    const status = rows.find((r) => r.action === "APPLICATION_STATUS")!;
    expect(status).toMatchObject({ targetType: "application", actorRole: "ALUMNI", details: { from: "SUBMITTED", to: "REVIEWED" } });
    expect(JSON.stringify(rows)).not.toContain("secret note");
  });

  it("keeps the rows of a deleted account with an empty actor", async () => {
    const { token } = await createUserAndLogin("APPLICANT");
    await request(app).delete("/me/account").set(auth(token)).send({ password: PASSWORD });

    const rows = await prisma.auditLog.findMany({ orderBy: { createdAt: "asc" } });
    expect(rows.map((r) => r.action)).toEqual(["LOGIN", "ACCOUNT_DELETE"]);
    expect(rows.every((r) => r.actorId === null)).toBe(true);
  });
});

describe("GET /admin/audit-logs", () => {
  it("filters by action and day, newest first (200)", async () => {
    const { token } = await createUserAndLogin("ADMIN");
    const alumni = await createUser("ALUMNI");
    await prisma.auditLog.create({ data: { action: "JOB_CREATE", actorId: alumni.id, createdAt: new Date("2026-01-10T10:00:00Z") } });

    const all = await request(app).get("/admin/audit-logs").set(auth(token));
    expect(all.status).toBe(200);
    expect(all.body.items.map((r: { action: string }) => r.action)).toEqual(["LOGIN", "JOB_CREATE"]);

    const jobs = await request(app).get("/admin/audit-logs?action=JOB_CREATE&from=2026-01-10&to=2026-01-10").set(auth(token));
    expect(jobs.body.total).toBe(1);
    expect(jobs.body.items[0].actor).toMatchObject({ id: alumni.id, name: alumni.name });

    const none = await request(app).get("/admin/audit-logs?from=2026-01-11&to=2026-01-12").set(auth(token));
    expect(none.body.total).toBe(0);
  });

  it("rejects an unknown action (400) and anyone but an admin (403)", async () => {
    const { token } = await createUserAndLogin("ADMIN");
    expect((await request(app).get("/admin/audit-logs?action=HACK").set(auth(token))).status).toBe(400);
    const { token: alumni } = await createUserAndLogin("ALUMNI");
    expect((await request(app).get("/admin/audit-logs").set(auth(alumni))).status).toBe(403);
  });
});

describe("GET /admin/overview", () => {
  it("counts users, jobs, applications and open queues, with zeros filled in (200)", async () => {
    const { token } = await createUserAndLogin("ADMIN");
    const alumni = await createUser("ALUMNI");
    await createUser("ALUMNI", { alumniStatus: "PENDING" });
    const applicant = await createUser("APPLICANT");
    await prisma.user.update({ where: { id: applicant.id }, data: { status: "SUSPENDED" } });
    const job = await createJob(alumni.id);
    await createJob(alumni.id, { status: "CLOSED" });
    const cv = await createDocument(applicant.id);
    await prisma.application.create({ data: { jobId: job.id, applicantId: applicant.id, cvDocumentId: cv.id } });

    const res = await request(app).get("/admin/overview").set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      users: { byRole: { APPLICANT: 1, ALUMNI: 2, ADMIN: 1 }, suspended: 1 },
      jobs: { OPEN: 1, CLOSED: 1 },
      applications: { SUBMITTED: 1, REVIEWED: 0, ACCEPTED: 0, REJECTED: 0 },
      pendingAlumni: 1,
      pendingTestimonials: 0,
    });
  });
});
