import request from "supertest";
import { app } from "../src/app";
import { outbox } from "../src/lib/mailer";
import { prisma } from "../src/lib/prisma";
import { createSkills, createUserAndLogin, fakePdf, resetDb } from "./helpers";

// One end-to-end story through the whole API, the way the frontend will use it.
beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

async function registerAndLogin(email: string, role: "APPLICANT" | "ALUMNI") {
  const reg = await request(app).post("/auth/register").send({ email, name: email.split("@")[0], password: "Secret123", role });
  expect(reg.status).toBe(201);
  const login = await request(app).post("/auth/login").send({ email, password: "Secret123" });
  expect(login.status).toBe(200);
  return login.body.accessToken as string;
}

describe("TCancy end-to-end", () => {
  it("alumni gets verified and posts a job; applicant finds it, applies, gets accepted", async () => {
    const [svelte, ts] = await createSkills("Svelte", "TypeScript");
    const { token: admin } = await createUserAndLogin("ADMIN");

    // 1. Alumni registers and uploads proof.
    const alumni = await registerAndLogin("rina@alumni.test", "ALUMNI");
    const proof = await request(app)
      .post("/alumni/proof")
      .set(auth(alumni))
      .attach("file", fakePdf(), { filename: "ijazah.pdf", contentType: "application/pdf" });
    expect(proof.status).toBe(201);

    // 2. Admin finds them in the queue, checks the file and approves.
    const queue = await request(app).get("/admin/alumni?status=PENDING").set(auth(admin));
    const alumniId = queue.body.items[0].id;
    expect((await request(app).get(`/admin/alumni/${alumniId}/proof`).set(auth(admin))).status).toBe(200);
    const approve = await request(app).patch(`/admin/alumni/${alumniId}`).set(auth(admin)).send({ decision: "VERIFIED" });
    expect(approve.status).toBe(200);

    // 3. Alumni posts a job.
    const created = await request(app)
      .post("/jobs")
      .set(auth(alumni))
      .send({
        title: "Frontend Intern",
        company: "Acme",
        type: "INTERNSHIP",
        workMode: "REMOTE",
        description: "Build the TCancy UI",
        skillIds: [svelte.id, ts.id],
      });
    expect(created.status).toBe(201);
    const jobId = created.body.job.id;

    // 4. Applicant registers, searches with filters, opens the job and applies.
    const applicant = await registerAndLogin("budi@student.test", "APPLICANT");
    const search = await request(app).get(`/jobs?q=frontend&type=INTERNSHIP&skills=${svelte.id}&page=1&limit=5`);
    expect(search.body.items.map((j: { id: string }) => j.id)).toEqual([jobId]);
    expect((await request(app).get(`/jobs/${jobId}`)).status).toBe(200);

    const cv = await request(app)
      .post("/me/documents/cv")
      .set(auth(applicant))
      .attach("file", fakePdf(), { filename: "cv.pdf", contentType: "application/pdf" });
    expect(cv.status).toBe(201);
    const applied = await request(app)
      .post(`/jobs/${jobId}/applications`)
      .set(auth(applicant))
      .send({ cvDocumentId: cv.body.document.id, coverNote: "Svelte is my favourite framework" });
    expect(applied.status).toBe(201);
    const applicationId = applied.body.application.id;

    // 5. Alumni reviews applicants, downloads the CV and accepts.
    const applicants = await request(app).get(`/jobs/${jobId}/applications`).set(auth(alumni));
    expect(applicants.body.items.map((a: { id: string }) => a.id)).toEqual([applicationId]);
    expect((await request(app).get(`/applications/${applicationId}/cv`).set(auth(alumni))).status).toBe(200);
    const accepted = await request(app)
      .patch(`/applications/${applicationId}/status`)
      .set(auth(alumni))
      .send({ status: "ACCEPTED" });
    expect(accepted.status).toBe(200);

    // 6. Applicant sees the result; nothing can be withdrawn any more.
    const mine = await request(app).get("/me/applications").set(auth(applicant));
    expect(mine.body.items[0]).toMatchObject({ id: applicationId, status: "ACCEPTED" });
    expect((await request(app).delete(`/me/applications/${applicationId}`).set(auth(applicant))).status).toBe(409);

    // 7. Three emails went out, one per event.
    expect(outbox.map((m) => [m.to, m.subject])).toEqual([
      ["rina@alumni.test", "Your TCancy alumni account is verified"],
      ["rina@alumni.test", "New application for Frontend Intern"],
      ["budi@student.test", "Update on your application for Frontend Intern"],
    ]);

    // 8. Alumni closes the job: it disappears from the public list.
    await request(app)
      .put(`/jobs/${jobId}`)
      .set(auth(alumni))
      .send({
        title: "Frontend Intern",
        company: "Acme",
        type: "INTERNSHIP",
        workMode: "REMOTE",
        description: "Build the TCancy UI",
        status: "CLOSED",
      });
    expect((await request(app).get("/jobs")).body.total).toBe(0);

    // 9. Applicant writes a testimonial; it shows on the landing page only after an admin approves it.
    const written = await request(app)
      .post("/testimonials")
      .set(auth(applicant))
      .send({ applicationId, content: "Got my first internship through TCancy!", showName: true });
    expect(written.status).toBe(201);
    expect((await request(app).get("/testimonials")).body.items).toHaveLength(0);
    await request(app).patch(`/admin/testimonials/${written.body.testimonial.id}`).set(auth(admin)).send({ status: "APPROVED" });
    expect((await request(app).get("/testimonials")).body.items[0]).toMatchObject({ name: "budi", company: "Acme" });

    // 10. Everything above left a trail for the admin.
    const log = await request(app).get("/admin/audit-logs?action=APPLICATION_STATUS").set(auth(admin));
    expect(log.body.items[0]).toMatchObject({ targetId: applicationId, details: { from: "SUBMITTED", to: "ACCEPTED" } });
  });
});
