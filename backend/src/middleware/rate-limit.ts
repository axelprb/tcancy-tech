import type { NextFunction, Request, Response } from "express";
import { ipKeyGenerator, MemoryStore, rateLimit, type Options } from "express-rate-limit";
import { HttpError } from "../lib/errors";

const MINUTE = 60 * 1000;
const stores: MemoryStore[] = [];

// ponytail: counters live in memory, so they reset on restart and only work with one API container. Use Redis for more.
function limiter(options: Partial<Options>) {
  const store = new MemoryStore();
  stores.push(store);
  return rateLimit({
    store,
    // Through the error handler, so a 429 has the same shape as every other error.
    handler: (_req: Request, _res: Response, next: NextFunction) =>
      next(new HttpError(429, "RATE_LIMITED", "Too many attempts. Please try again later")),
    ...options,
  });
}

// Tests share one IP, so they start each case with empty counters.
export async function resetRateLimits() {
  await Promise.all(stores.map((store) => store.resetAll()));
}

const accountKey = (req: Request, email: unknown) =>
  `${ipKeyGenerator(req.ip ?? "")}|${String(email).toLowerCase().slice(0, 254)}`;

export const loginIpLimit = limiter({ windowMs: MINUTE, limit: 60 });

// Guards one account against password guessing. Keyed by IP as well, so nobody can lock another person out.
export const loginAccountLimit = limiter({
  windowMs: 15 * MINUTE,
  limit: 5,
  keyGenerator: (req) => accountKey(req, req.body?.email),
  // Only wrong passwords count, not successful logins or typos in the email format.
  skipSuccessfulRequests: true,
  requestWasSuccessful: (_req, res) => res.statusCode !== 401,
});

// After a password reset: the wrong guesses that led to it must not block the login that follows.
export const clearLoginFailures = (req: Request, email: string) => loginAccountLimit.resetKey(accountKey(req, email));

// Generous, because a whole campus can share one public IP.
export const registerLimit = limiter({ windowMs: 60 * MINUTE, limit: 20 });
export const forgotPasswordLimit = limiter({ windowMs: 60 * MINUTE, limit: 20 });

// For logged-in actions that ask for the password again. Use after requireAuth; only wrong passwords (403) count.
export const passwordCheckLimit = limiter({
  windowMs: 15 * MINUTE,
  limit: 5,
  keyGenerator: (req) => req.user!.id,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (_req, res) => res.statusCode !== 403,
});
