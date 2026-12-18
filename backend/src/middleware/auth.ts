import type { NextFunction, Request, Response } from "express";
import type { Role } from "../generated/prisma/client";
import { HttpError } from "../lib/errors";
import { prisma } from "../lib/prisma";
import { verifyAccessToken } from "../lib/tokens";

// 401 when there is no valid "Authorization: Bearer <token>" header.
// The account is read on every request (one primary key lookup), so a suspended or deleted account loses access at once
// instead of keeping its access token for up to 15 minutes. The role comes from the database for the same reason.
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
  const claims = token ? verifyAccessToken(token) : null;
  const user = claims && (await prisma.user.findUnique({ where: { id: claims.sub }, select: { role: true, status: true } }));
  if (!user) throw new HttpError(401, "UNAUTHORIZED", "Login required");
  // 401 so the frontend tries to refresh; the refresh answers 403 ACCOUNT_SUSPENDED and the frontend logs out.
  if (user.status === "SUSPENDED") throw new HttpError(401, "ACCOUNT_SUSPENDED", "This account is suspended");
  req.user = { id: claims.sub, role: user.role };
  next();
}

// 403 when logged in but with the wrong role. Use after requireAuth.
export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw new HttpError(403, "FORBIDDEN", "You are not allowed to do this");
    }
    next();
  };
}
