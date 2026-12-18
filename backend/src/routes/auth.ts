import argon2 from "argon2";
import { Router, type Response } from "express";
import { z } from "zod";
import { config } from "../config";
import { audit } from "../lib/audit";
import { HttpError, parse } from "../lib/errors";
import { prisma } from "../lib/prisma";
import { hashToken, newToken, signAccessToken } from "../lib/tokens";
import { sendMail } from "../lib/mailer";
import { toPublicUser } from "../lib/users";
import { requireAuth } from "../middleware/auth";
import {
  clearLoginFailures,
  forgotPasswordLimit,
  loginAccountLimit,
  loginIpLimit,
  passwordCheckLimit,
  registerLimit,
} from "../middleware/rate-limit";
import type { User } from "../generated/prisma/client";

export const authRouter = Router();

const REFRESH_COOKIE = "refresh_token";
// The cookie only goes back to /auth/*, never to the rest of the API.
const cookieOptions = {
  httpOnly: true,
  secure: config.cookieSecure,
  sameSite: "strict" as const,
  path: "/auth",
};

const email = z.email().max(254).transform((e) => e.toLowerCase());

const newPassword = z
  .string()
  .min(8, "At least 8 characters")
  .max(128)
  .regex(/[A-Za-z]/, "Must contain a letter")
  .regex(/[0-9]/, "Must contain a number");

const registerSchema = z.object({
  email,
  name: z.string().trim().min(1).max(100),
  password: newPassword,
  // ADMIN is never self-registered; it comes from the seed.
  role: z.enum(["APPLICANT", "ALUMNI"]),
});

const loginSchema = z.object({ email, password: z.string().min(1).max(128) });
const forgotSchema = z.object({ email });
const resetSchema = z.object({ token: z.string().max(100), password: newPassword });
const changeSchema = z.object({ currentPassword: z.string().min(1).max(128), newPassword });

// Compared against when the email does not exist, so a missing account takes as long as a wrong password.
const dummyHash = argon2.hash("not-a-real-password");

// Creates a new refresh token row, sets the cookie, and returns the body every login-like endpoint sends.
async function startSession(res: Response, user: User) {
  const token = newToken();
  const expiresAt = new Date(Date.now() + config.refreshTokenDays * 24 * 60 * 60 * 1000);
  await prisma.refreshToken.create({ data: { userId: user.id, tokenHash: hashToken(token), expiresAt } });
  res.cookie(REFRESH_COOKIE, token, { ...cookieOptions, expires: expiresAt });
  return { accessToken: signAccessToken(user), user: toPublicUser(user) };
}

authRouter.post("/register", registerLimit, async (req, res) => {
  const body = parse(registerSchema, req.body);
  const existing = await prisma.user.findUnique({ where: { email: body.email } });
  if (existing) throw new HttpError(409, "EMAIL_TAKEN", "Email is already registered");

  const user = await prisma.user.create({
    data: {
      email: body.email,
      name: body.name,
      role: body.role,
      passwordHash: await argon2.hash(body.password),
    },
  });
  await audit(req, "REGISTER", { actor: user });
  res.status(201).json({ user: toPublicUser(user) });
});

authRouter.post("/login", loginIpLimit, loginAccountLimit, async (req, res) => {
  const body = parse(loginSchema, req.body);
  const user = await prisma.user.findUnique({ where: { email: body.email } });
  const ok = await argon2.verify(user?.passwordHash ?? (await dummyHash), body.password);
  // Same message for unknown email and wrong password, so emails cannot be probed.
  if (!user || !ok) {
    // The typed email is not logged: it is often a password typed into the wrong field.
    await audit(req, "LOGIN_FAILED", { actor: user });
    throw new HttpError(401, "INVALID_CREDENTIALS", "Email or password is wrong");
  }
  // Only after the right password, so a suspension does not reveal that the account exists.
  if (user.status === "SUSPENDED") throw new HttpError(403, "ACCOUNT_SUSPENDED", "This account is suspended");

  // Expired tokens are useless. Revoked ones stay until they expire, because reuse detection needs them.
  await prisma.refreshToken.deleteMany({ where: { userId: user.id, expiresAt: { lt: new Date() } } });
  await audit(req, "LOGIN", { actor: user });
  res.json(await startSession(res, user));
});

authRouter.post("/forgot-password", forgotPasswordLimit, async (req, res) => {
  const body = parse(forgotSchema, req.body);
  const user = await prisma.user.findUnique({ where: { email: body.email } });
  // At most one email every 2 minutes per account, so nobody can flood someone else's inbox.
  const recent =
    user &&
    (await prisma.passwordResetToken.findFirst({
      where: { userId: user.id, createdAt: { gt: new Date(Date.now() - 2 * 60 * 1000) } },
    }));

  if (user && !recent) {
    const token = newToken();
    const expiresAt = new Date(Date.now() + config.passwordResetMinutes * 60 * 1000);
    // Only the newest link works.
    await prisma.$transaction([
      prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
      prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: hashToken(token), expiresAt } }),
    ]);
    // Not awaited: the extra seconds would reveal that the account exists. sendMail never throws.
    // The token is after "#", which browsers do not send to servers, so it stays out of the access logs.
    void sendMail({
      to: user.email,
      subject: "Reset your TCancy password",
      text: `Hi ${user.name},\n\nOpen this link to choose a new password. It works once and expires in ${config.passwordResetMinutes} minutes:\n${config.frontendOrigin}/reset-password#${token}\n\nIf you did not ask for this, ignore this email. Your password stays the same.`,
    });
  }
  res.json({ message: "If the email is registered, we sent a link" });
});

authRouter.post("/reset-password", async (req, res) => {
  const body = parse(resetSchema, req.body);
  const row = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(body.token) },
    include: { user: true },
  });
  if (!row || row.expiresAt < new Date()) {
    throw new HttpError(400, "INVALID_RESET_TOKEN", "This link is invalid or has expired");
  }

  const passwordHash = await argon2.hash(body.password);
  await prisma.$transaction([
    // Fails if the same link was used a moment ago, which rolls everything back.
    prisma.passwordResetToken.delete({ where: { id: row.id } }),
    prisma.user.update({ where: { id: row.userId }, data: { passwordHash } }),
    // Whoever knew the old password is logged out everywhere.
    prisma.refreshToken.updateMany({ where: { userId: row.userId, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  clearLoginFailures(req, row.user.email);
  await audit(req, "PASSWORD_RESET", { actor: row.user });
  res.clearCookie(REFRESH_COOKIE, cookieOptions);
  res.status(204).end();
});

authRouter.post("/change-password", requireAuth, passwordCheckLimit, async (req, res) => {
  const body = parse(changeSchema, req.body);
  const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
  if (!user) throw new HttpError(401, "UNAUTHORIZED", "Login required");
  // 403, not 401: the session is fine, so the frontend must not try to refresh it.
  if (!(await argon2.verify(user.passwordHash, body.currentPassword))) {
    throw new HttpError(403, "INVALID_PASSWORD", "Current password is wrong");
  }

  const passwordHash = await argon2.hash(body.newPassword);
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
    prisma.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } }),
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
  ]);
  await audit(req, "PASSWORD_CHANGE");
  // Every session ended above; this device gets a new one so the user stays logged in here.
  res.json(await startSession(res, user));
});

authRouter.post("/refresh", async (req, res) => {
  const token: string | undefined = req.cookies?.[REFRESH_COOKIE];
  if (!token) throw new HttpError(401, "NO_SESSION", "Please log in again");

  const row = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!row || row.expiresAt < new Date()) {
    res.clearCookie(REFRESH_COOKIE, cookieOptions);
    throw new HttpError(401, "NO_SESSION", "Please log in again");
  }

  // Revoke atomically: if two requests race with the same token, only one wins.
  const revoked = await prisma.refreshToken.updateMany({
    where: { id: row.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (revoked.count === 0) {
    // A token that was already used came back: assume it was stolen and end every session of this user.
    await prisma.refreshToken.updateMany({
      where: { userId: row.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    res.clearCookie(REFRESH_COOKIE, cookieOptions);
    await audit(req, "TOKEN_REUSED", { actor: await prisma.user.findUnique({ where: { id: row.userId } }) });
    throw new HttpError(401, "TOKEN_REUSED", "Please log in again");
  }

  const user = await prisma.user.findUniqueOrThrow({ where: { id: row.userId } });
  if (user.status === "SUSPENDED") {
    res.clearCookie(REFRESH_COOKIE, cookieOptions);
    throw new HttpError(403, "ACCOUNT_SUSPENDED", "This account is suspended");
  }
  res.json(await startSession(res, user));
});

authRouter.post("/logout", async (req, res) => {
  const token: string | undefined = req.cookies?.[REFRESH_COOKIE];
  const row = token ? await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } }) : null;
  if (row && !row.revokedAt) {
    await prisma.refreshToken.updateMany({ where: { id: row.id, revokedAt: null }, data: { revokedAt: new Date() } });
    await audit(req, "LOGOUT", { actor: row.user });
  }
  res.clearCookie(REFRESH_COOKIE, cookieOptions);
  res.status(204).end();
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
  if (!user) throw new HttpError(401, "UNAUTHORIZED", "Login required");
  res.json({ user: toPublicUser(user) });
});
