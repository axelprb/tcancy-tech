import request from "supertest";
import { app } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { signAccessToken } from "../src/lib/tokens";
import {
  createDocument,
  createJob,
  createUser,
  createUserAndLogin,
  fakeMp4,
  fakePdf,
  fakePng,
  resetDb,
  storedFiles,
} from "./helpers";

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const MB = 1024 * 1024;

const uploadCv = (token: string, file = fakePdf(), filename = "cv.pdf", contentType = "application/pdf") =>
  request(app).post("/me/documents/cv").set(auth(token)).attach("file", file, { filename, contentType });
const uploadVideo = (token: string, file = fakeMp4(), filename = "intro.mp4", contentType = "video/mp4") =>
  request(app).post("/me/documents/video").set(auth(token)).attach("file", file, { filename, contentType });

// Follows a { url } answer the way a browser would, without an Authorization header.
const open = (url: string) => request(app).get(new URL(url).pathname.replace(/^\/api/, ""));

describe("uploading documents", () => {
  it("stores a CV and a video under random names and lists them, newest first (201)", async () => {
    const { token } = await createUserAndLogin();

    const cv = await uploadCv(token, fakePdf(), "CV Bùdi.pdf");
    const video = await uploadVideo(token);

    expect(cv.status).toBe(201);
    expect(cv.body.document).toMatchObject({ type: "CV", name: "CV Bùdi.pdf", inUse: false });
    expect(cv.body.document.path).toBeUndefined();
    expect(video.status).toBe(201);
    expect(storedFiles("cvs")[0]).toMatch(/^[0-9a-f-]{36}\.pdf$/);
    expect(storedFiles("videos")[0]).toMatch(/^[0-9a-f-]{36}\.mp4$/);
    expect(storedFiles("tmp")).toHaveLength(0);

    const list = await request(app).get("/me/documents").set(auth(token));
    expect(list.body.items.map((d: { type: string }) => d.type)).toEqual(["VIDEO", "CV"]);
  });

  it("accepts a video over the 2 MB CV limit, and rejects files over their own limit (413)", async () => {
    const { token } = await createUserAndLogin();
    expect((await uploadVideo(token, fakeMp4(3 * MB))).status).toBe(201);

    const cv = await uploadCv(token, fakePdf(2 * MB + 1));
    expect(cv.status).toBe(413);
    expect(cv.body.error).toMatchObject({ code: "FILE_TOO_LARGE", message: "File is larger than 2 MB" });
    expect((await uploadVideo(token, fakeMp4(20 * MB + 1))).status).toBe(413);
    expect([...storedFiles("cvs"), ...storedFiles("tmp")]).toHaveLength(0);
  });

  it("rejects the wrong type and disguised files, and keeps nothing (400)", async () => {
    const { token } = await createUserAndLogin();
    const results = [
      await uploadCv(token, fakePng(), "cv.png", "image/png"),
      await uploadVideo(token, fakePdf(), "cv.pdf", "application/pdf"),
      await uploadVideo(token, fakePdf(), "fake.mp4", "video/mp4"),
      await uploadVideo(token, fakeMp4(), "fake.webm", "video/webm"),
    ];
    for (const res of results) {
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("INVALID_FILE_TYPE");
    }
    expect([...storedFiles("cvs"), ...storedFiles("videos"), ...storedFiles("tmp")]).toHaveLength(0);
  });

  it("stops at 5 CVs and 2 videos and does not keep the extra file (409)", async () => {
    const { user, token } = await createUserAndLogin();
    for (let i = 0; i < 5; i++) await createDocument(user.id, "CV");
    for (let i = 0; i < 2; i++) await createDocument(user.id, "VIDEO");

    for (const res of [await uploadCv(token), await uploadVideo(token)]) {
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("DOCUMENT_LIMIT");
    }
    expect([...storedFiles("cvs"), ...storedFiles("videos")]).toHaveLength(0);
  });

  it("rejects an alumni (403) and a request without a token (401)", async () => {
    const { token } = await createUserAndLogin("ALUMNI");
    expect((await uploadCv(token)).status).toBe(403);
    expect((await request(app).get("/me/documents")).status).toBe(401);
  });
});

describe("opening documents", () => {
  it("gives the owner a temporary link that supports seeking (200)", async () => {
    const { token } = await createUserAndLogin();
    const file = fakeMp4(5000);
    const { id } = (await uploadVideo(token, file)).body.document;

    const link = await request(app).get(`/me/documents/${id}/link`).set(auth(token));
    expect(link.status).toBe(200);
    const full = await open(link.body.url).buffer(true);
    expect(full.headers["content-type"]).toBe("video/mp4");
    expect(Buffer.compare(full.body, file)).toBe(0);
    expect((await open(link.body.url).set("Range", "bytes=0-99")).status).toBe(206);
  });

  it("hides documents of other users (404)", async () => {
    const other = await createUser();
    const document = await createDocument(other.id);
    const { token } = await createUserAndLogin();

    expect((await request(app).get(`/me/documents/${document.id}/link`).set(auth(token))).status).toBe(404);
    expect((await request(app).delete(`/me/documents/${document.id}`).set(auth(token))).status).toBe(404);
    expect((await request(app).get("/me/documents").set(auth(token))).body.items).toEqual([]);
  });

  it("does not accept a made-up link or an access token as a link, nor a link as an access token", async () => {
    const { user, token } = await createUserAndLogin();
    const { id } = (await uploadCv(token)).body.document;
    const { url } = (await request(app).get(`/me/documents/${id}/link`).set(auth(token))).body;

    expect((await request(app).get("/files/made-up")).status).toBe(404);
    expect((await request(app).get(`/files/${signAccessToken(user)}`)).status).toBe(404);
    expect((await request(app).get("/me/documents").set(auth(url.split("/").pop()))).status).toBe(401);
  });
});

describe("documents in applications", () => {
  async function setup() {
    const owner = await createUserAndLogin("ALUMNI");
    const applicant = await createUserAndLogin("APPLICANT");
    const job = await createJob(owner.user.id);
    const cvDocumentId = (await uploadCv(applicant.token)).body.document.id;
    const videoDocumentId = (await uploadVideo(applicant.token)).body.document.id;
    const applied = await request(app)
      .post(`/jobs/${job.id}/applications`)
      .set(auth(applicant.token))
      .send({ cvDocumentId, videoDocumentId });
    return { owner, applicant, job, cvDocumentId, videoDocumentId, applicationId: applied.body.application.id as string };
  }

  it("lets the applicant and the job owner watch the video, nobody else", async () => {
    const { owner, applicant, applicationId } = await setup();
    const video = (token: string) => request(app).get(`/applications/${applicationId}/video`).set(auth(token));

    for (const { token } of [owner, applicant]) {
      const res = await video(token);
      expect(res.status).toBe(200);
      expect((await open(res.body.url)).status).toBe(200);
    }
    const stranger = await createUserAndLogin("ALUMNI");
    expect((await video(stranger.token)).status).toBe(403);
  });

  it("keeps a CV that is in use (409), but lets the applicant delete a video at any time", async () => {
    const { owner, applicant, cvDocumentId, videoDocumentId, applicationId } = await setup();
    const remove = (id: string) => request(app).delete(`/me/documents/${id}`).set(auth(applicant.token));

    const refused = await remove(cvDocumentId);
    expect(refused.status).toBe(409);
    expect(refused.body.error.code).toBe("DOCUMENT_IN_USE");
    expect(storedFiles("cvs")).toHaveLength(1);

    expect((await remove(videoDocumentId)).status).toBe(200);
    expect(storedFiles("videos")).toHaveLength(0);
    const detail = await request(app).get(`/applications/${applicationId}`).set(auth(owner.token));
    expect(detail.body.application.hasVideo).toBe(false);
    expect((await request(app).get(`/applications/${applicationId}/video`).set(auth(owner.token))).status).toBe(404);

    // Once the application is withdrawn, the CV is free again.
    await request(app).delete(`/me/applications/${applicationId}`).set(auth(applicant.token));
    expect((await remove(cvDocumentId)).status).toBe(200);
    expect(storedFiles("cvs")).toHaveLength(0);
  });

  it("lets one CV be used for several jobs", async () => {
    const { owner, applicant, cvDocumentId } = await setup();
    const second = await createJob(owner.user.id);
    const res = await request(app).post(`/jobs/${second.id}/applications`).set(auth(applicant.token)).send({ cvDocumentId });
    expect(res.status).toBe(201);
  });
});
