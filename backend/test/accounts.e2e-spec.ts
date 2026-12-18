import request from "supertest";
import { app } from "../src/app";
import { outbox } from "../src/lib/mailer";
import { prisma } from "../src/lib/prisma";
import {
  createDocument,
  createJob,
  createUser,
  createUserAndLogin,
  fakePdf,
  login,
  PASSWORD,
  resetDb,
  storedFiles,
} from "./helpers";

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const refreshCookie = (setCookie: string[]) => setCookie.find((c) => c.startsWith("refresh_token="))!.split(";")[0];

describe("GET /admin/users", () => {
  it("lists every account with role, status and search filters (200)", async () => {
    const { token } = await createUserAndLogin("ADMIN");
    await createUser("APPLICANT", { name: "Budi Santoso" });
    const rina = await createUser("ALUMNI", { name: "Rina" });
    await prisma.user.update({ where: { id: rina.id }, data: { status: "SUSPENDED" } });

    const all = await request(app).get("/admin/users").set(auth(token));
    expect(all.status).toBe(200);
    expect(all.body.total).toBe(3);
    expect(all.body.items[0]).not.toHaveProperty("passwordHash");

    const alumni = await request(app).get("/admin/users?role=ALUMNI&status=SUSPENDED").set(auth(token));
    expect(alumni.body.items.map((u: { name: string }) => u.name)).toEqual(["Rina"]);

    const search = await request(app).get("/admin/users?q=santoso").set(auth(token));
    expect(search.body.items.map((u: { name: string }) => u.name)).toEqual(["Budi Santoso"]);
  });

  it("is admin only (403)", async () => {
    const { token } = await createUserAndLogin("ALUMNI");
    expect((await request(app).get("/admin/users").set(auth(token))).status).toBe(403);
  });
});

describe("PATCH /admin/users/:id/status", () => {
  it("suspends an account: the old access token and refresh cookie stop working at once", async () => {
    const { token: admin } = await createUserAndLogin("ADMIN");
    const { user, token, cookie } = await createUserAndLogin("APPLICANT");

    const res = await request(app).patch(`/admin/users/${user.id}/status`).set(auth(admin)).send({ status: "SUSPENDED" });
    expect(res.status).toBe(200);
    expect(res.body.user.status).toBe("SUSPENDED");
    expect(outbox.at(-1)?.subject).toMatch(/suspended/);

    const me = await request(app).get("/auth/me").set(auth(token));
    expect(me.status).toBe(401);
    expect(me.body.error.code).toBe("ACCOUNT_SUSPENDED");
    const refresh = await request(app).post("/auth/refresh").set("Cookie", refreshCookie(cookie));
    expect(refresh.status).toBe(401);
  });

  it("blocks login with the right password (403) but still says wrong password for a wrong one (401)", async () => {
    const user = await createUser("APPLICANT", { alumniStatus: null });
    await prisma.user.update({ where: { id: user.id }, data: { status: "SUSPENDED" } });

    const right = await request(app).post("/auth/login").send({ email: user.email, password: PASSWORD });
    expect(right.status).toBe(403);
    expect(right.body.error.code).toBe("ACCOUNT_SUSPENDED");
    const wrong = await request(app).post("/auth/login").send({ email: user.email, password: "Wrong1234" });
    expect(wrong.status).toBe(401);
  });

  it("refuses a refresh once the account is suspended (403)", async () => {
    const { user, cookie } = await createUserAndLogin("APPLICANT");
    await prisma.user.update({ where: { id: user.id }, data: { status: "SUSPENDED" } });

    const res = await request(app).post("/auth/refresh").set("Cookie", refreshCookie(cookie));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("ACCOUNT_SUSPENDED");
  });

  it("reactivates an account so it can log in again (200)", async () => {
    const { token: admin } = await createUserAndLogin("ADMIN");
    const user = await createUser("APPLICANT");
    await prisma.user.update({ where: { id: user.id }, data: { status: "SUSPENDED" } });

    const res = await request(app).patch(`/admin/users/${user.id}/status`).set(auth(admin)).send({ status: "ACTIVE" });
    expect(res.status).toBe(200);
    expect(outbox.at(-1)?.subject).toMatch(/active again/);
    await expect(login(user.email)).resolves.toHaveProperty("token");
  });

  it("returns the user unchanged when the status is the same (200)", async () => {
    const { token: admin } = await createUserAndLogin("ADMIN");
    const user = await createUser("APPLICANT");
    const res = await request(app).patch(`/admin/users/${user.id}/status`).set(auth(admin)).send({ status: "ACTIVE" });
    expect(res.status).toBe(200);
    expect(outbox).toHaveLength(0);
  });

  it("never suspends an admin (403)", async () => {
    const { user, token } = await createUserAndLogin("ADMIN");
    const res = await request(app).patch(`/admin/users/${user.id}/status`).set(auth(token)).send({ status: "SUSPENDED" });
    expect(res.status).toBe(403);
  });

  it("answers 404 for an unknown user and 400 for an unknown status", async () => {
    const { token } = await createUserAndLogin("ADMIN");
    const user = await createUser("APPLICANT");
    expect((await request(app).patch("/admin/users/nope/status").set(auth(token)).send({ status: "ACTIVE" })).status).toBe(404);
    expect((await request(app).patch(`/admin/users/${user.id}/status`).set(auth(token)).send({ status: "GONE" })).status).toBe(400);
  });

  it("hides the jobs of a suspended alumni and refuses applications to them", async () => {
    const alumni = await createUser("ALUMNI");
    const job = await createJob(alumni.id);
    const { token } = await createUserAndLogin("APPLICANT");
    const cv = await createDocument((await prisma.user.findFirstOrThrow({ where: { role: "APPLICANT" } })).id);
    await prisma.user.update({ where: { id: alumni.id }, data: { status: "SUSPENDED" } });

    const list = await request(app).get("/jobs");
    expect(list.body.total).toBe(0);
    const apply = await request(app).post(`/jobs/${job.id}/applications`).set(auth(token)).send({ cvDocumentId: cv.id });
    expect(apply.status).toBe(400);
    expect(apply.body.error.code).toBe("JOB_CLOSED");
  });
});

describe("DELETE /me/account", () => {
  it("deletes an applicant with their applications, documents and files (204)", async () => {
    const alumni = await createUser("ALUMNI");
    const job = await createJob(alumni.id);
    const { user, token } = await createUserAndLogin("APPLICANT");
    const upload = await request(app)
      .post("/me/documents/cv")
      .set(auth(token))
      .attach("file", fakePdf(), { filename: "cv.pdf", contentType: "application/pdf" });
    await request(app).post(`/jobs/${job.id}/applications`).set(auth(token)).send({ cvDocumentId: upload.body.document.id });
    expect(storedFiles("cvs")).toHaveLength(1);

    const res = await request(app).delete("/me/account").set(auth(token)).send({ password: PASSWORD });
    expect(res.status).toBe(204);
    expect(await prisma.user.findUnique({ where: { id: user.id } })).toBeNull();
    expect(await prisma.application.count()).toBe(0);
    expect(await prisma.document.count()).toBe(0);
    expect(storedFiles("cvs")).toHaveLength(0);
    // The old token is useless now.
    expect((await request(app).get("/auth/me").set(auth(token))).status).toBe(401);
  });

  it("deletes an alumni with their jobs and proof file (204)", async () => {
    const { user, token } = await createUserAndLogin("ALUMNI", { alumniStatus: null });
    await request(app)
      .post("/alumni/proof")
      .set(auth(token))
      .attach("file", fakePdf(), { filename: "proof.pdf", contentType: "application/pdf" });
    await createJob(user.id);

    const res = await request(app).delete("/me/account").set(auth(token)).send({ password: PASSWORD });
    expect(res.status).toBe(204);
    expect(await prisma.job.count()).toBe(0);
    expect(storedFiles("proofs")).toHaveLength(0);
  });

  it("refuses a wrong password (403) and keeps the account", async () => {
    const { user, token } = await createUserAndLogin("APPLICANT");
    const res = await request(app).delete("/me/account").set(auth(token)).send({ password: "Wrong1234" });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("INVALID_PASSWORD");
    expect(await prisma.user.findUnique({ where: { id: user.id } })).not.toBeNull();
  });

  it("is not available to admins (403) or without login (401)", async () => {
    const { token } = await createUserAndLogin("ADMIN");
    expect((await request(app).delete("/me/account").set(auth(token)).send({ password: PASSWORD })).status).toBe(403);
    expect((await request(app).delete("/me/account").send({ password: PASSWORD })).status).toBe(401);
  });
});
