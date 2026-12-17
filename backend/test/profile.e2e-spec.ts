import request from "supertest";
import { app } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { createDocument, createJob, createSkills, createUserAndLogin, resetDb } from "./helpers";

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const get = (token: string) => request(app).get("/me/profile").set(auth(token));
const put = (token: string, body: object) => request(app).put("/me/profile").set(auth(token)).send(body);

describe("GET /me/profile", () => {
  it("returns an empty profile for an account that never saved one (200)", async () => {
    const { user, token } = await createUserAndLogin();
    const res = await get(token);

    expect(res.status).toBe(200);
    expect(res.body.profile).toEqual({
      name: user.name,
      classYear: null,
      phone: null,
      company: null,
      preferredType: null,
      preferredLocation: null,
      skills: [],
    });
  });

  it("rejects a request without a token (401) and an admin (403)", async () => {
    expect((await request(app).get("/me/profile")).status).toBe(401);
    const { token } = await createUserAndLogin("ADMIN");
    expect((await get(token)).status).toBe(403);
  });
});

describe("PUT /me/profile", () => {
  it("saves an applicant's profile and replaces it on the next save (200)", async () => {
    const { token } = await createUserAndLogin("APPLICANT");
    const [node, sql] = await createSkills("Node.js", "SQL");

    const first = await put(token, {
      name: "Budi Santoso",
      classYear: 2022,
      phone: "+62 812-3456-7890",
      preferredType: "INTERNSHIP",
      preferredLocation: "Surabaya",
      skillIds: [sql.id, node.id, node.id],
    });
    expect(first.status).toBe(200);
    expect(first.body.profile).toMatchObject({ classYear: 2022, phone: "+62 812-3456-7890", preferredType: "INTERNSHIP" });
    expect(first.body.profile.skills).toEqual([node, sql]);

    await put(token, { name: "Budi", phone: "", skillIds: [sql.id] });
    const { profile } = (await get(token)).body;
    expect(profile).toMatchObject({ name: "Budi", classYear: null, phone: null, preferredType: null, skills: [sql] });
  });

  it("saves only alumni fields for an alumni (200)", async () => {
    const { token } = await createUserAndLogin("ALUMNI");
    const [skill] = await createSkills("SQL");

    const res = await put(token, { name: "Sari", classYear: 2015, company: "Acme", phone: "081234567890", skillIds: [skill.id] });

    expect(res.status).toBe(200);
    expect(res.body.profile).toMatchObject({ name: "Sari", classYear: 2015, company: "Acme", phone: null, skills: [] });
  });

  it.each([
    ["an empty name", { name: " " }, "name"],
    ["a class year in the future", { classYear: new Date().getFullYear() + 1 }, "classYear"],
    ["a class year that is too old", { classYear: 1900 }, "classYear"],
    ["a phone number with letters", { phone: "call me maybe" }, "phone"],
    ["an unknown job type", { preferredType: "FREELANCE" }, "preferredType"],
    ["an unknown skill", { skillIds: [999999] }, "skillIds"],
    ["more than 20 skills", { skillIds: Array.from({ length: 21 }, (_, i) => i + 1) }, "skillIds"],
  ])("rejects %s (400)", async (_label, override, field) => {
    const { token } = await createUserAndLogin("APPLICANT");
    const res = await put(token, { name: "Budi", ...override });

    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe(field);
  });
});

describe("who can see profile data", () => {
  it("shows phone, class year and skills to the job owner, and never in public job data", async () => {
    const owner = await createUserAndLogin("ALUMNI");
    const applicant = await createUserAndLogin("APPLICANT");
    const job = await createJob(owner.user.id);
    const [skill] = await createSkills("SQL");
    await put(owner.token, { name: "Sari", classYear: 2015, company: "Secret Corp" });
    await put(applicant.token, { name: "Budi", classYear: 2022, phone: "081234567890", skillIds: [skill.id] });
    const cv = await createDocument(applicant.user.id);
    await request(app).post(`/jobs/${job.id}/applications`).set(auth(applicant.token)).send({ cvDocumentId: cv.id });

    const list = await request(app).get(`/jobs/${job.id}/applications`).set(auth(owner.token));
    expect(list.body.items[0].applicant).toMatchObject({ classYear: 2022, phone: "081234567890", skills: [skill] });

    const stranger = await createUserAndLogin("ALUMNI");
    const denied = await request(app).get(`/applications/${list.body.items[0].id}`).set(auth(stranger.token));
    expect(denied.status).toBe(403);
    expect(denied.text).not.toContain("081234567890");

    const publicJobs = await request(app).get("/jobs");
    expect(publicJobs.body.items[0].owner).toEqual({ id: owner.user.id, name: "Sari" });
    expect(publicJobs.text).not.toContain("Secret Corp");
  });

  it("shows company and class year to the admin in the alumni list", async () => {
    const alumni = await createUserAndLogin("ALUMNI");
    const admin = await createUserAndLogin("ADMIN");
    await put(alumni.token, { name: "Sari", classYear: 2015, company: "Acme" });

    const res = await request(app).get("/admin/alumni").set(auth(admin.token));
    expect(res.body.items[0]).toMatchObject({ classYear: 2015, company: "Acme" });
  });
});
