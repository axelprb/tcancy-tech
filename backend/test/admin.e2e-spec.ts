import fs from "node:fs";
import path from "node:path";
import request from "supertest";
import { app } from "../src/app";
import { config } from "../src/config";
import { outbox } from "../src/lib/mailer";
import { prisma } from "../src/lib/prisma";
import { createUser, createUserAndLogin, fakePdf, fakePng, resetDb, storedFiles } from "./helpers";

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

// An alumni who has uploaded proof and is waiting for review.
async function pendingAlumni(name = "Rina") {
  const user = await createUser("ALUMNI", { alumniStatus: null, name });
  await prisma.user.update({ where: { id: user.id }, data: { alumniStatus: "PENDING", proofPath: null } });
  return user;
}

describe("POST /alumni/proof (file upload)", () => {
  it("stores a PDF and marks the alumni PENDING (201)", async () => {
    const { user, token } = await createUserAndLogin("ALUMNI", { alumniStatus: null });

    const res = await request(app)
      .post("/alumni/proof")
      .set(auth(token))
      .attach("file", fakePdf(), { filename: "ijazah.pdf", contentType: "application/pdf" });

    expect(res.status).toBe(201);
    expect(res.body.user.alumniStatus).toBe("PENDING");

    const saved = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(saved.proofPath).toMatch(/^proofs\/[0-9a-f-]{36}\.pdf$/);
    expect(fs.existsSync(path.join(config.uploadDir, saved.proofPath!))).toBe(true);
  });

  it("accepts PNG images (201)", async () => {
    const { token } = await createUserAndLogin("ALUMNI", { alumniStatus: null });

    const res = await request(app)
      .post("/alumni/proof")
      .set(auth(token))
      .attach("file", fakePng(), { filename: "ktm.png", contentType: "image/png" });

    expect(res.status).toBe(201);
  });

  it("replaces the old file and clears a previous rejection when re-uploading (201)", async () => {
    const { user, token } = await createUserAndLogin("ALUMNI", { alumniStatus: null });
    await request(app).post("/alumni/proof").set(auth(token))
      .attach("file", fakePdf(), { filename: "a.pdf", contentType: "application/pdf" });
    const first = await prisma.user.update({
      where: { id: user.id },
      data: { alumniStatus: "REJECTED", rejectionReason: "Blurry" },
    });

    const res = await request(app).post("/alumni/proof").set(auth(token))
      .attach("file", fakePdf(), { filename: "b.pdf", contentType: "application/pdf" });

    expect(res.status).toBe(201);
    const second = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(second).toMatchObject({ alumniStatus: "PENDING", rejectionReason: null });
    expect(second.proofPath).not.toBe(first.proofPath);
    expect(fs.existsSync(path.join(config.uploadDir, first.proofPath!))).toBe(false);
  });

  it("rejects an upload without a token (401)", async () => {
    const res = await request(app)
      .post("/alumni/proof")
      .attach("file", fakePdf(), { filename: "a.pdf", contentType: "application/pdf" });
    expect(res.status).toBe(401);
  });

  it("rejects an applicant (403)", async () => {
    const { token } = await createUserAndLogin("APPLICANT");
    const res = await request(app).post("/alumni/proof").set(auth(token))
      .attach("file", fakePdf(), { filename: "a.pdf", contentType: "application/pdf" });
    expect(res.status).toBe(403);
  });

  it("rejects a file type that is not allowed (400)", async () => {
    const { token } = await createUserAndLogin("ALUMNI", { alumniStatus: null });

    const res = await request(app).post("/alumni/proof").set(auth(token))
      .attach("file", Buffer.from("hello"), { filename: "notes.txt", contentType: "text/plain" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_FILE_TYPE");
  });

  it("rejects a text file disguised as a PDF and does not keep it (400)", async () => {
    const { token } = await createUserAndLogin("ALUMNI", { alumniStatus: null });

    const res = await request(app).post("/alumni/proof").set(auth(token))
      .attach("file", Buffer.from("just text, not a pdf"), { filename: "fake.pdf", contentType: "application/pdf" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_FILE_TYPE");
    expect([...storedFiles("proofs"), ...storedFiles("tmp")]).toHaveLength(0);
  });

  it("rejects a file larger than 2 MB (413)", async () => {
    const { token } = await createUserAndLogin("ALUMNI", { alumniStatus: null });

    const res = await request(app).post("/alumni/proof").set(auth(token))
      .attach("file", fakePdf(2 * 1024 * 1024 + 1), { filename: "big.pdf", contentType: "application/pdf" });

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe("FILE_TOO_LARGE");
  });

  it("rejects a request without a file (400)", async () => {
    const { token } = await createUserAndLogin("ALUMNI", { alumniStatus: null });

    const res = await request(app).post("/alumni/proof").set(auth(token)).field("note", "forgot the file");

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("FILE_REQUIRED");
  });

  it("rejects an alumni who is already verified (409)", async () => {
    const { token } = await createUserAndLogin("ALUMNI");

    const res = await request(app).post("/alumni/proof").set(auth(token))
      .attach("file", fakePdf(), { filename: "a.pdf", contentType: "application/pdf" });

    expect(res.status).toBe(409);
    expect([...storedFiles("proofs"), ...storedFiles("tmp")]).toHaveLength(0);
  });
});

describe("GET /admin/alumni", () => {
  it("lists alumni with status filter, search and pagination (200)", async () => {
    const { token } = await createUserAndLogin("ADMIN");
    await pendingAlumni("Rina");
    await pendingAlumni("Budi");
    await createUser("ALUMNI", { name: "Sari" }); // verified
    await createUser("APPLICANT", { name: "Not alumni" });

    const all = await request(app).get("/admin/alumni").set(auth(token));
    expect(all.status).toBe(200);
    expect(all.body.total).toBe(3);

    const pending = await request(app).get("/admin/alumni?status=PENDING&limit=1").set(auth(token));
    expect(pending.body).toMatchObject({ total: 2, limit: 1, totalPages: 2 });
    expect(pending.body.items).toHaveLength(1);

    const search = await request(app).get("/admin/alumni?q=budi").set(auth(token));
    expect(search.body.items.map((u: { name: string }) => u.name)).toEqual(["Budi"]);
  });

  it("rejects a non-admin (403)", async () => {
    const { token } = await createUserAndLogin("ALUMNI");
    const res = await request(app).get("/admin/alumni").set(auth(token));
    expect(res.status).toBe(403);
  });

  it("rejects a request without a token (401)", async () => {
    const res = await request(app).get("/admin/alumni");
    expect(res.status).toBe(401);
  });
});

describe("PATCH /admin/alumni/:id", () => {
  it("verifies an alumni and emails them (200)", async () => {
    const { token } = await createUserAndLogin("ADMIN");
    const alumni = await pendingAlumni();

    const res = await request(app).patch(`/admin/alumni/${alumni.id}`).set(auth(token)).send({ decision: "VERIFIED" });

    expect(res.status).toBe(200);
    expect(res.body.user.alumniStatus).toBe("VERIFIED");
    expect(outbox).toHaveLength(1);
    expect(outbox[0]).toMatchObject({ to: alumni.email, subject: expect.stringContaining("verified") });
  });

  it("rejects an alumni with a reason that ends up in the email (200)", async () => {
    const { token } = await createUserAndLogin("ADMIN");
    const alumni = await pendingAlumni();

    const res = await request(app)
      .patch(`/admin/alumni/${alumni.id}`)
      .set(auth(token))
      .send({ decision: "REJECTED", reason: "Photo is unreadable" });

    expect(res.status).toBe(200);
    const saved = await prisma.user.findUniqueOrThrow({ where: { id: alumni.id } });
    expect(saved).toMatchObject({ alumniStatus: "REJECTED", rejectionReason: "Photo is unreadable" });
    expect(outbox[0].text).toContain("Photo is unreadable");
    // The alumni sees the reason on the verification page too.
    expect(res.body.user.rejectionReason).toBe("Photo is unreadable");
  });

  it("requires a reason when rejecting (400)", async () => {
    const { token } = await createUserAndLogin("ADMIN");
    const alumni = await pendingAlumni();

    const res = await request(app).patch(`/admin/alumni/${alumni.id}`).set(auth(token)).send({ decision: "REJECTED" });

    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe("reason");
    expect(outbox).toHaveLength(0);
  });

  it("refuses to decide twice (409)", async () => {
    const { token } = await createUserAndLogin("ADMIN");
    const verified = await createUser("ALUMNI");

    const res = await request(app).patch(`/admin/alumni/${verified.id}`).set(auth(token)).send({ decision: "REJECTED", reason: "x" });

    expect(res.status).toBe(409);
  });

  it("returns 404 for a user who is not an alumni", async () => {
    const { token } = await createUserAndLogin("ADMIN");
    const applicant = await createUser("APPLICANT");

    const res = await request(app).patch(`/admin/alumni/${applicant.id}`).set(auth(token)).send({ decision: "VERIFIED" });
    expect(res.status).toBe(404);
  });
});

describe("GET /admin/alumni/:id/proof", () => {
  it("lets the admin download the uploaded file (200)", async () => {
    const { token: alumniToken, user } = await createUserAndLogin("ALUMNI", { alumniStatus: null });
    const pdf = fakePdf(500);
    await request(app).post("/alumni/proof").set(auth(alumniToken))
      .attach("file", pdf, { filename: "ijazah.pdf", contentType: "application/pdf" });
    const { token } = await createUserAndLogin("ADMIN");

    const res = await request(app).get(`/admin/alumni/${user.id}/proof`).set(auth(token)).buffer(true);

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toBe("application/pdf");
    expect(Buffer.compare(res.body, pdf)).toBe(0);
  });

  it("returns 404 when no proof was uploaded", async () => {
    const { token } = await createUserAndLogin("ADMIN");
    const alumni = await pendingAlumni();

    const res = await request(app).get(`/admin/alumni/${alumni.id}/proof`).set(auth(token));
    expect(res.status).toBe(404);
  });
});

describe("verification flow", () => {
  it("register → upload proof → admin approves → email → alumni can post a job", async () => {
    await request(app)
      .post("/auth/register")
      .send({ email: "alumni@test.local", name: "Alumni", password: "Secret123", role: "ALUMNI" });
    const login = await request(app).post("/auth/login").send({ email: "alumni@test.local", password: "Secret123" });
    const alumniToken = login.body.accessToken;
    const job = { title: "Intern", company: "Acme", type: "INTERNSHIP", workMode: "REMOTE", description: "Help" };

    // Not verified yet: cannot post.
    expect((await request(app).post("/jobs").set(auth(alumniToken)).send(job)).status).toBe(403);

    await request(app).post("/alumni/proof").set(auth(alumniToken))
      .attach("file", fakePdf(), { filename: "ijazah.pdf", contentType: "application/pdf" });

    const { token: adminToken } = await createUserAndLogin("ADMIN");
    const queue = await request(app).get("/admin/alumni?status=PENDING").set(auth(adminToken));
    const id = queue.body.items[0].id;
    await request(app).patch(`/admin/alumni/${id}`).set(auth(adminToken)).send({ decision: "VERIFIED" });

    expect(outbox.map((m) => m.to)).toEqual(["alumni@test.local"]);
    expect((await request(app).post("/jobs").set(auth(alumniToken)).send(job)).status).toBe(201);
  });
});
