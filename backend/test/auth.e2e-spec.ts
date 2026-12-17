import request from "supertest";
import { app } from "../src/app";
import { outbox } from "../src/lib/mailer";
import { prisma } from "../src/lib/prisma";
import { signAccessToken } from "../src/lib/tokens";
import { createUser, createUserAndLogin, login, PASSWORD, resetDb } from "./helpers";

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

// Returns just the "refresh_token=..." part of a Set-Cookie header, as a browser would send it back.
function refreshCookie(setCookie: string[]): string {
  const cookie = setCookie.find((c) => c.startsWith("refresh_token="));
  if (!cookie) throw new Error("no refresh cookie");
  return cookie.split(";")[0];
}

describe("POST /auth/register", () => {
  const valid = { email: "Budi@Example.com", name: "Budi", password: "Secret123", role: "APPLICANT" };

  it("creates a user and never returns the password hash (201)", async () => {
    const res = await request(app).post("/auth/register").send(valid);

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: "budi@example.com", name: "Budi", role: "APPLICANT" });
    expect(res.body.user.passwordHash).toBeUndefined();

    const saved = await prisma.user.findUniqueOrThrow({ where: { email: "budi@example.com" } });
    expect(saved.passwordHash).not.toBe("Secret123");
    expect(saved.passwordHash.startsWith("$argon2")).toBe(true);
  });

  it("rejects a duplicate email (409)", async () => {
    await request(app).post("/auth/register").send(valid);
    const res = await request(app).post("/auth/register").send({ ...valid, email: "budi@example.com" });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("EMAIL_TAKEN");
  });

  it.each([
    ["invalid email", { email: "not-an-email" }, "email"],
    ["short password", { password: "Ab1" }, "password"],
    ["password without a number", { password: "abcdefghij" }, "password"],
    ["missing name", { name: undefined }, "name"],
    ["self-registering as admin", { role: "ADMIN" }, "role"],
  ])("rejects %s (400)", async (_label, override, field) => {
    const res = await request(app).post("/auth/register").send({ ...valid, ...override });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.details.map((d: { path: string }) => d.path)).toContain(field);
  });

  it("limits registrations from one IP (429)", async () => {
    for (let i = 0; i < 20; i++) await request(app).post("/auth/register").send({});
    const res = await request(app).post("/auth/register").send(valid);

    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe("RATE_LIMITED");
  });

  it("rejects a malformed JSON body (400)", async () => {
    const res = await request(app)
      .post("/auth/register")
      .set("Content-Type", "application/json")
      .send("{not json");

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_JSON");
  });
});

describe("POST /auth/login", () => {
  it("returns an access token, the user and an httpOnly refresh cookie (200)", async () => {
    const user = await createUser("ALUMNI");

    const res = await request(app).post("/auth/login").send({ email: user.email.toUpperCase(), password: PASSWORD });

    expect(res.status).toBe(200);
    expect(typeof res.body.accessToken).toBe("string");
    expect(res.body.user).toMatchObject({ id: user.id, role: "ALUMNI" });
    const cookie = (res.headers["set-cookie"] as unknown as string[]).join(";");
    expect(cookie).toMatch(/refresh_token=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/Path=\/auth/);
  });

  it("rejects a wrong password (401)", async () => {
    const user = await createUser();
    const res = await request(app).post("/auth/login").send({ email: user.email, password: "Wrong1234" });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("blocks the 6th wrong password for one account, but not other accounts (429)", async () => {
    const [target, other] = [await createUser(), await createUser()];
    const attempt = (email: string, password: string) => request(app).post("/auth/login").send({ email, password });

    for (let i = 0; i < 5; i++) expect((await attempt(target.email, "Wrong1234")).status).toBe(401);

    // Even the right password is refused now, and changing the letter case does not get around it.
    const blocked = await attempt(target.email.toUpperCase(), PASSWORD);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe("RATE_LIMITED");
    expect((await attempt(other.email, PASSWORD)).status).toBe(200);
  });

  it("does not count successful logins (200)", async () => {
    const user = await createUser();
    for (let i = 0; i < 7; i++) await login(user.email);
  });

  it("removes expired refresh tokens of that user", async () => {
    const { user } = await createUserAndLogin();
    await prisma.refreshToken.updateMany({ data: { expiresAt: new Date(0) } });
    await login(user.email);
    expect(await prisma.refreshToken.count()).toBe(1);
  });

  it("gives the same answer for an unknown email (401)", async () => {
    const res = await request(app).post("/auth/login").send({ email: "nobody@test.local", password: PASSWORD });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
  });
});

describe("GET /auth/me", () => {
  it("returns the current user with a valid token (200)", async () => {
    const { user, token } = await createUserAndLogin();

    const res = await request(app).get("/auth/me").set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(user.id);
  });

  it("rejects a request without a token (401)", async () => {
    const res = await request(app).get("/auth/me");
    expect(res.status).toBe(401);
  });

  it("rejects a tampered token (401)", async () => {
    const { token } = await createUserAndLogin();
    const res = await request(app).get("/auth/me").set("Authorization", `Bearer ${token}x`);
    expect(res.status).toBe(401);
  });

  it("rejects a valid token for a deleted user (401)", async () => {
    const user = await createUser();
    const token = signAccessToken(user);
    await prisma.user.delete({ where: { id: user.id } });

    const res = await request(app).get("/auth/me").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(401);
  });
});

describe("POST /auth/refresh", () => {
  it("issues a new access token and rotates the refresh cookie (200)", async () => {
    const { cookie } = await createUserAndLogin();

    const res = await request(app).post("/auth/refresh").set("Cookie", refreshCookie(cookie));

    expect(res.status).toBe(200);
    expect(typeof res.body.accessToken).toBe("string");
    const next = refreshCookie(res.headers["set-cookie"] as unknown as string[]);
    expect(next).not.toBe(refreshCookie(cookie));
  });

  it("rejects a request without a cookie (401)", async () => {
    const res = await request(app).post("/auth/refresh");
    expect(res.status).toBe(401);
  });

  it("rejects an unknown token (401)", async () => {
    const res = await request(app).post("/auth/refresh").set("Cookie", "refresh_token=made-up");
    expect(res.status).toBe(401);
  });

  it("rejects an expired token (401)", async () => {
    const { user, cookie } = await createUserAndLogin();
    await prisma.refreshToken.updateMany({ where: { userId: user.id }, data: { expiresAt: new Date(0) } });

    const res = await request(app).post("/auth/refresh").set("Cookie", refreshCookie(cookie));
    expect(res.status).toBe(401);
  });

  it("treats a reused token as stolen and ends every session of that user (401)", async () => {
    const { user, cookie } = await createUserAndLogin();
    const first = await request(app).post("/auth/refresh").set("Cookie", refreshCookie(cookie));
    const newest = refreshCookie(first.headers["set-cookie"] as unknown as string[]);

    // The old token is used again, e.g. by an attacker who copied it.
    const reuse = await request(app).post("/auth/refresh").set("Cookie", refreshCookie(cookie));
    expect(reuse.status).toBe(401);
    expect(reuse.body.error.code).toBe("TOKEN_REUSED");

    // The legitimate newest token no longer works either.
    const after = await request(app).post("/auth/refresh").set("Cookie", newest);
    expect(after.status).toBe(401);
    expect(await prisma.refreshToken.count({ where: { userId: user.id, revokedAt: null } })).toBe(0);
  });
});

describe("password reset", () => {
  const forgot = (email: string) => request(app).post("/auth/forgot-password").send({ email });
  const reset = (token: string, password = "NewPass456") =>
    request(app).post("/auth/reset-password").send({ token, password });

  // The email is sent in the background, so wait for it before reading the link.
  async function requestToken(email: string) {
    await forgot(email);
    for (let i = 0; i < 50 && !outbox.length; i++) await new Promise((r) => setTimeout(r, 20));
    return outbox[0].text.match(/reset-password#(\S+)/)![1];
  }

  it("changes the password, ends every session and works only once", async () => {
    const { user, cookie } = await createUserAndLogin();
    // Too many wrong guesses: the reset must also lift this block.
    for (let i = 0; i < 5; i++) await request(app).post("/auth/login").send({ email: user.email, password: "Wrong1234" });
    const token = await requestToken(user.email);
    expect(outbox[0].to).toBe(user.email);
    expect((await prisma.passwordResetToken.findFirstOrThrow()).tokenHash).not.toBe(token);

    expect((await reset(token)).status).toBe(204);

    expect((await request(app).post("/auth/refresh").set("Cookie", refreshCookie(cookie))).status).toBe(401);
    expect((await request(app).post("/auth/login").send({ email: user.email, password: PASSWORD })).status).toBe(401);
    await login(user.email, "NewPass456");
    const again = await reset(token, "Another789");
    expect(again.status).toBe(400);
    expect(again.body.error.code).toBe("INVALID_RESET_TOKEN");
  });

  it("gives the same answer for an unknown email and sends nothing (200)", async () => {
    const user = await createUser();
    const known = await forgot(user.email);
    const unknown = await forgot("nobody@test.local");

    expect(unknown.status).toBe(200);
    expect(unknown.body).toEqual(known.body);
    expect(await prisma.passwordResetToken.count()).toBe(1);
  });

  it("sends one email when asked twice in a row", async () => {
    const user = await createUser();
    const token = await requestToken(user.email);
    await forgot(user.email);

    expect(outbox).toHaveLength(1);
    expect((await reset(token)).status).toBe(204);
  });

  it("replaces an older link with the newest one", async () => {
    const user = await createUser();
    const old = await requestToken(user.email);
    await prisma.passwordResetToken.updateMany({ data: { createdAt: new Date(Date.now() - 5 * 60 * 1000) } });
    outbox.length = 0;
    const newest = await requestToken(user.email);

    expect((await reset(old)).status).toBe(400);
    expect((await reset(newest)).status).toBe(204);
  });

  it("rejects an expired link (400)", async () => {
    const user = await createUser();
    const token = await requestToken(user.email);
    await prisma.passwordResetToken.updateMany({ data: { expiresAt: new Date(0) } });
    expect((await reset(token)).status).toBe(400);
  });

  it("rejects a weak password and keeps the link usable (400)", async () => {
    const user = await createUser();
    const token = await requestToken(user.email);

    const res = await reset(token, "short");
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe("password");
    expect((await reset(token)).status).toBe(204);
  });

  it("limits requests from one IP (429)", async () => {
    for (let i = 0; i < 20; i++) await forgot("nobody@test.local");
    expect((await forgot("nobody@test.local")).status).toBe(429);
  });
});

describe("POST /auth/change-password", () => {
  const change = (token: string, currentPassword: string, newPassword = "NewPass456") =>
    request(app).post("/auth/change-password").set("Authorization", `Bearer ${token}`).send({ currentPassword, newPassword });

  it("changes the password, logs out other devices and keeps this one (200)", async () => {
    const { user, token, cookie } = await createUserAndLogin();

    const res = await change(token, PASSWORD);

    expect(res.status).toBe(200);
    const mine = refreshCookie(res.headers["set-cookie"] as unknown as string[]);
    expect((await request(app).post("/auth/refresh").set("Cookie", mine)).status).toBe(200);
    expect((await request(app).post("/auth/login").send({ email: user.email, password: PASSWORD })).status).toBe(401);
    await login(user.email, "NewPass456");
    expect((await request(app).post("/auth/refresh").set("Cookie", refreshCookie(cookie))).status).toBe(401);
  });

  it("rejects a wrong current password (403) and blocks the 6th guess (429)", async () => {
    const { token } = await createUserAndLogin();
    for (let i = 0; i < 5; i++) {
      const res = await change(token, "Wrong1234");
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe("INVALID_PASSWORD");
    }
    expect((await change(token, PASSWORD)).status).toBe(429);
  });

  it("rejects a weak new password (400) and a request without a token (401)", async () => {
    const { token } = await createUserAndLogin();
    expect((await change(token, PASSWORD, "short")).status).toBe(400);
    expect((await change("nope", PASSWORD)).status).toBe(401);
  });
});

describe("POST /auth/logout", () => {
  it("revokes the refresh token so it cannot be used again (204)", async () => {
    const { cookie } = await createUserAndLogin();

    const res = await request(app).post("/auth/logout").set("Cookie", refreshCookie(cookie));
    expect(res.status).toBe(204);

    const refresh = await request(app).post("/auth/refresh").set("Cookie", refreshCookie(cookie));
    expect(refresh.status).toBe(401);
  });

  it("succeeds even without a session (204)", async () => {
    const res = await request(app).post("/auth/logout");
    expect(res.status).toBe(204);
  });
});

describe("unknown routes", () => {
  it("returns 404 in the standard error shape", async () => {
    const res = await request(app).get("/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});

describe("full flow", () => {
  it("register → login → me → refresh → logout", async () => {
    const reg = await request(app)
      .post("/auth/register")
      .send({ email: "flow@test.local", name: "Flow", password: "Secret123", role: "ALUMNI" });
    expect(reg.status).toBe(201);

    const { token, cookie } = await login("flow@test.local", "Secret123");
    const me = await request(app).get("/auth/me").set("Authorization", `Bearer ${token}`);
    expect(me.body.user.email).toBe("flow@test.local");

    const refreshed = await request(app).post("/auth/refresh").set("Cookie", refreshCookie(cookie));
    expect(refreshed.status).toBe(200);

    const out = await request(app)
      .post("/auth/logout")
      .set("Cookie", refreshCookie(refreshed.headers["set-cookie"] as unknown as string[]));
    expect(out.status).toBe(204);
  });
});
