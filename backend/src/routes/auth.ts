import argon2 from "argon2";
import { Router, type Response } from "express";
import { z } from "zod";
import { config } from "../config";
import { HttpError, parse } from "../lib/errors";
import { prisma } from "../lib/prisma";
import { hashToken, newRefreshToken, signAccessToken } from "../lib/tokens";
import { toPublicUser } from "../lib/users";
import { requireAuth } from "../middleware/auth";
import { loginAccountLimit, loginIpLimit, registerLimit } from "../middleware/rate-limit";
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

const registerSchema = z.object({
  email,
  name: z.string().trim().min(1).max(100),
  password: z
    .string()
    .min(8, "At least 8 characters")
    .max(128)
    .regex(/[A-Za-z]/, "Must contain a letter")
    .regex(/[0-9]/, "Must contain a number"),
  // ADMIN is never self-registered; it comes from the seed.
  role: z.enum(["APPLICANT", "ALUMNI"]),
});

const loginSchema = z.object({ email, password: z.string().min(1).max(128) });

// Compared against when the email does not exist, so a missing account takes as long as a wrong password.
const dummyHash = argon2.hash("not-a-real-password");

// Creates a new refresh token row, sets the cookie, and returns the body every login-like endpoint sends.
async function startSession(res: Response, user: User) {
  const token = newRefreshToken();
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
  res.status(201).json({ user: toPublicUser(user) });
});

authRouter.post("/login", loginIpLimit, loginAccountLimit, async (req, res) => {
  const body = parse(loginSchema, req.body);
  const user = await prisma.user.findUnique({ where: { email: body.email } });
  const ok = await argon2.verify(user?.passwordHash ?? (await dummyHash), body.password);
  // Same message for unknown email and wrong password, so emails cannot be probed.
  if (!user || !ok) throw new HttpError(401, "INVALID_CREDENTIALS", "Email or password is wrong");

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
    throw new HttpError(401, "TOKEN_REUSED", "Please log in again");
  }

  const user = await prisma.user.findUniqueOrThrow({ where: { id: row.userId } });
  res.json(await startSession(res, user));
});

authRouter.post("/logout", async (req, res) => {
  const token: string | undefined = req.cookies?.[REFRESH_COOKIE];
  if (token) {
    await prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  res.clearCookie(REFRESH_COOKIE, cookieOptions);
  res.status(204).end();
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
  if (!user) throw new HttpError(401, "UNAUTHORIZED", "Login required");
  res.json({ user: toPublicUser(user) });
});
