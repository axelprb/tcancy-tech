import request from "supertest";
import { app } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { createJob, createSkills, createUser, createUserAndLogin, resetDb } from "./helpers";

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

function validJob(skillIds: number[] = []) {
  return {
    title: "Frontend Intern",
    company: "Tokopedia",
    type: "INTERNSHIP",
    workMode: "HYBRID",
    location: "Jakarta",
    description: "Build UI with Svelte",
    requirements: "Knows HTML and CSS",
    deadline: "2099-01-31",
    skillIds,
  };
}

describe("GET /skills", () => {
  it("lists skills sorted by name (200)", async () => {
    await createSkills("TypeScript", "Go", "Docker");

    const res = await request(app).get("/skills");

    expect(res.status).toBe(200);
    expect(res.body.items.map((s: { name: string }) => s.name)).toEqual(["Docker", "Go", "TypeScript"]);
  });
});

describe("POST /jobs", () => {
  it("lets a verified alumni create a job with skills (201)", async () => {
    const { user, token } = await createUserAndLogin("ALUMNI");
    const [svelte, ts] = await createSkills("Svelte", "TypeScript");

    const res = await request(app).post("/jobs").set(auth(token)).send(validJob([ts.id, svelte.id]));

    expect(res.status).toBe(201);
    expect(res.body.job).toMatchObject({
      title: "Frontend Intern",
      type: "INTERNSHIP",
      requirements: "Knows HTML and CSS",
      deadline: "2099-01-31",
      status: "OPEN",
      owner: { id: user.id, name: user.name },
    });
    expect(res.body.job.skills.map((s: { name: string }) => s.name)).toEqual(["Svelte", "TypeScript"]);
  });

  it("rejects a request without a token (401)", async () => {
    const res = await request(app).post("/jobs").send(validJob());
    expect(res.status).toBe(401);
  });

  it("rejects an applicant (403)", async () => {
    const { token } = await createUserAndLogin("APPLICANT");
    const res = await request(app).post("/jobs").set(auth(token)).send(validJob());

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });

  it.each(["PENDING", "REJECTED", null] as const)("rejects an alumni whose status is %s (403)", async (status) => {
    const { token } = await createUserAndLogin("ALUMNI", { alumniStatus: status });
    const res = await request(app).post("/jobs").set(auth(token)).send(validJob());

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("NOT_VERIFIED");
  });

  it.each([
    ["missing title", { title: undefined }, "title"],
    ["unknown type", { type: "FREELANCE" }, "type"],
    ["bad deadline", { deadline: "31-01-2027" }, "deadline"],
    ["past deadline", { deadline: "2020-01-01" }, "deadline"],
    ["non-numeric skill id", { skillIds: ["x"] }, "skillIds.0"],
  ])("rejects %s (400)", async (_label, override, field) => {
    const { token } = await createUserAndLogin("ALUMNI");
    const res = await request(app).post("/jobs").set(auth(token)).send({ ...validJob(), ...override });

    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d: { path: string }) => d.path)).toContain(field);
  });

  it("rejects a skill id that does not exist (400)", async () => {
    const { token } = await createUserAndLogin("ALUMNI");
    const res = await request(app).post("/jobs").set(auth(token)).send(validJob([999]));

    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe("skillIds");
  });
});

describe("GET /jobs/:id", () => {
  it("returns a job that exists (200)", async () => {
    const owner = await createUser("ALUMNI");
    const job = await createJob(owner.id, { title: "Data Analyst" });

    const res = await request(app).get(`/jobs/${job.id}`);

    expect(res.status).toBe(200);
    expect(res.body.job).toMatchObject({ id: job.id, title: "Data Analyst", owner: { id: owner.id } });
  });

  it("returns 404 for a job that does not exist", async () => {
    const res = await request(app).get("/jobs/00000000-0000-0000-0000-000000000000");

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});

describe("PUT /jobs/:id", () => {
  it("lets the owner update the job and replace its skills (200)", async () => {
    const { user, token } = await createUserAndLogin("ALUMNI");
    const [go, docker] = await createSkills("Go", "Docker");
    const job = await createJob(user.id, { skillIds: [go.id] });

    const res = await request(app)
      .put(`/jobs/${job.id}`)
      .set(auth(token))
      .send({ ...validJob([docker.id]), title: "Platform Engineer", status: "CLOSED" });

    expect(res.status).toBe(200);
    expect(res.body.job).toMatchObject({ title: "Platform Engineer", status: "CLOSED" });
    expect(res.body.job.skills).toEqual([{ id: docker.id, name: "Docker" }]);
  });

  it("lets an expired job be edited while its deadline stays the same (200), but not moved to another past date (400)", async () => {
    const { user, token } = await createUserAndLogin("ALUMNI");
    const job = await createJob(user.id);
    await prisma.job.update({ where: { id: job.id }, data: { deadline: new Date("2020-01-01") } });
    const put = (deadline: string) =>
      request(app).put(`/jobs/${job.id}`).set(auth(token)).send({ ...validJob(), deadline });

    expect((await put("2020-01-01")).status).toBe(200);
    const moved = await put("2020-01-02");
    expect(moved.status).toBe(400);
    expect(moved.body.error.details[0].path).toBe("deadline");
  });

  it("rejects another alumni (403)", async () => {
    const owner = await createUser("ALUMNI");
    const job = await createJob(owner.id);
    const { token } = await createUserAndLogin("ALUMNI");

    const res = await request(app).put(`/jobs/${job.id}`).set(auth(token)).send(validJob());

    expect(res.status).toBe(403);
    const unchanged = await prisma.job.findUniqueOrThrow({ where: { id: job.id } });
    expect(unchanged.title).toBe(job.title);
  });

  it("returns 404 for a job that does not exist", async () => {
    const { token } = await createUserAndLogin("ALUMNI");
    const res = await request(app)
      .put("/jobs/00000000-0000-0000-0000-000000000000")
      .set(auth(token))
      .send(validJob());

    expect(res.status).toBe(404);
  });

  it("rejects an invalid body even from the owner (400)", async () => {
    const { user, token } = await createUserAndLogin("ALUMNI");
    const job = await createJob(user.id);

    const res = await request(app).put(`/jobs/${job.id}`).set(auth(token)).send({ title: "" });
    expect(res.status).toBe(400);
  });
});

describe("DELETE /jobs/:id", () => {
  it("lets the owner delete the job together with its skill links (200)", async () => {
    const { user, token } = await createUserAndLogin("ALUMNI");
    const [go] = await createSkills("Go");
    const job = await createJob(user.id, { skillIds: [go.id] });

    const res = await request(app).delete(`/jobs/${job.id}`).set(auth(token));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: job.id, deleted: true });
    expect(await prisma.job.count()).toBe(0);
    expect(await prisma.jobSkill.count()).toBe(0);
    expect(await prisma.skill.count()).toBe(1);
  });

  it("rejects another alumni (403)", async () => {
    const owner = await createUser("ALUMNI");
    const job = await createJob(owner.id);
    const { token } = await createUserAndLogin("ALUMNI");

    const res = await request(app).delete(`/jobs/${job.id}`).set(auth(token));

    expect(res.status).toBe(403);
    expect(await prisma.job.count()).toBe(1);
  });

  it("returns 404 for a job that does not exist", async () => {
    const { token } = await createUserAndLogin("ALUMNI");
    const res = await request(app).delete("/jobs/00000000-0000-0000-0000-000000000000").set(auth(token));
    expect(res.status).toBe(404);
  });
});

describe("GET /jobs (search, filter, pagination)", () => {
  // Five jobs with distinct createdAt so newest-first order is predictable.
  async function seedJobs() {
    const owner = await createUser("ALUMNI");
    const [ts, go, docker] = await createSkills("TypeScript", "Go", "Docker");
    const at = (minute: number) => new Date(Date.UTC(2026, 11, 1, 0, minute));
    await createJob(owner.id, { title: "Frontend Intern", type: "INTERNSHIP", workMode: "REMOTE", location: "Jakarta", skillIds: [ts.id], createdAt: at(1) });
    await createJob(owner.id, { title: "Backend Engineer", company: "Gojek", workMode: "HYBRID", location: "Jakarta Selatan", skillIds: [go.id, docker.id], createdAt: at(2) });
    await createJob(owner.id, { title: "DevOps Engineer", workMode: "ONSITE", location: "Surabaya", skillIds: [docker.id], createdAt: at(3) });
    await createJob(owner.id, { title: "Fullstack Engineer", description: "TypeScript and Go", location: null, skillIds: [ts.id, go.id], createdAt: at(4) });
    await createJob(owner.id, { title: "Old Closed Job", status: "CLOSED", createdAt: at(5) });
    return { ts, go, docker };
  }

  const titles = (res: request.Response) => res.body.items.map((j: { title: string }) => j.title);

  it("lists open jobs newest first with pagination metadata (200)", async () => {
    await seedJobs();

    const res = await request(app).get("/jobs");

    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(["Fullstack Engineer", "DevOps Engineer", "Backend Engineer", "Frontend Intern"]);
    expect(res.body).toMatchObject({ page: 1, limit: 10, total: 4, totalPages: 1 });
  });

  it("paginates with page and limit (200)", async () => {
    await seedJobs();

    const res = await request(app).get("/jobs?page=2&limit=3");

    expect(titles(res)).toEqual(["Frontend Intern"]);
    expect(res.body).toMatchObject({ page: 2, limit: 3, total: 4, totalPages: 2 });
  });

  it("searches title, company and description, ignoring case (200)", async () => {
    await seedJobs();

    expect(titles(await request(app).get("/jobs?q=engineer"))).toEqual([
      "Fullstack Engineer",
      "DevOps Engineer",
      "Backend Engineer",
    ]);
    expect(titles(await request(app).get("/jobs?q=GOJEK"))).toEqual(["Backend Engineer"]);
    expect(titles(await request(app).get("/jobs?q=typescript"))).toEqual(["Fullstack Engineer"]);
  });

  it("filters by type, work mode and location (200)", async () => {
    await seedJobs();

    expect(titles(await request(app).get("/jobs?type=INTERNSHIP"))).toEqual(["Frontend Intern"]);
    expect(titles(await request(app).get("/jobs?workMode=HYBRID"))).toEqual(["Backend Engineer"]);
    expect(titles(await request(app).get("/jobs?location=jakarta"))).toEqual(["Backend Engineer", "Frontend Intern"]);
  });

  it("filters by skills, requiring every listed skill (200)", async () => {
    const { ts, go, docker } = await seedJobs();

    expect(titles(await request(app).get(`/jobs?skills=${docker.id}`))).toEqual(["DevOps Engineer", "Backend Engineer"]);
    expect(titles(await request(app).get(`/jobs?skills=${ts.id},${go.id}`))).toEqual(["Fullstack Engineer"]);
  });

  it("shows closed jobs only when asked (200)", async () => {
    await seedJobs();
    expect(titles(await request(app).get("/jobs?status=CLOSED"))).toEqual(["Old Closed Job"]);
  });

  it("combines search, filters and pagination (200)", async () => {
    await seedJobs();

    const res = await request(app).get("/jobs?q=engineer&location=jakarta&limit=1");

    expect(titles(res)).toEqual(["Backend Engineer"]);
    expect(res.body.total).toBe(1);
  });

  it.each([
    ["limit above 50", "limit=51"],
    ["page 0", "page=0"],
    ["unknown status", "status=ARCHIVED"],
    ["malformed skills", "skills=go,docker"],
  ])("rejects %s (400)", async (_label, qs) => {
    const res = await request(app).get(`/jobs?${qs}`);
    expect(res.status).toBe(400);
  });
});

describe("GET /me/jobs", () => {
  it("lists only my jobs, including closed ones and application counts (200)", async () => {
    const { user, token } = await createUserAndLogin("ALUMNI");
    const other = await createUser("ALUMNI");
    await createJob(user.id, { title: "Mine open" });
    await createJob(user.id, { title: "Mine closed", status: "CLOSED" });
    await createJob(other.id, { title: "Not mine" });

    const res = await request(app).get("/me/jobs").set(auth(token));

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.items.map((j: { title: string }) => j.title).sort()).toEqual(["Mine closed", "Mine open"]);
    expect(res.body.items[0].applicationCount).toBe(0);

    const closed = await request(app).get("/me/jobs?status=CLOSED").set(auth(token));
    expect(closed.body.items.map((j: { title: string }) => j.title)).toEqual(["Mine closed"]);
  });

  it("rejects an applicant (403)", async () => {
    const { token } = await createUserAndLogin("APPLICANT");
    const res = await request(app).get("/me/jobs").set(auth(token));
    expect(res.status).toBe(403);
  });
});

describe("job flow", () => {
  it("create → find in search → update → close → delete", async () => {
    const { token } = await createUserAndLogin("ALUMNI");
    const [svelte] = await createSkills("Svelte");

    const created = await request(app).post("/jobs").set(auth(token)).send(validJob([svelte.id]));
    const id = created.body.job.id;

    const found = await request(app).get(`/jobs?q=tokopedia&skills=${svelte.id}`);
    expect(found.body.items.map((j: { id: string }) => j.id)).toEqual([id]);

    await request(app).put(`/jobs/${id}`).set(auth(token)).send({ ...validJob([svelte.id]), status: "CLOSED" });
    expect((await request(app).get("/jobs")).body.total).toBe(0);

    expect((await request(app).delete(`/jobs/${id}`).set(auth(token))).status).toBe(200);
    expect((await request(app).get(`/jobs/${id}`)).status).toBe(404);
  });
});
